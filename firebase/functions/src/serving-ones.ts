import { createHash,randomUUID } from 'node:crypto';
import { FieldValue,type Firestore } from 'firebase-admin/firestore';
import type { Auth } from 'firebase-admin/auth';
import { HttpsError } from 'firebase-functions/v2/https';
import { accountCommandSchema,accountDetailsSchema,resumeAccountSchema,actorIdSchema,roleSchema,uuidSchema } from '@campuslife/shared';
import { z } from 'zod';
import { authorize,type Principal } from './authorization';
import { directoryRow } from './administration';
const pendingSchema=z.object({kind:z.literal('serving_one'),actorUid:actorIdSchema,status:z.enum(['pending','complete']),action:z.enum(['create','update']),reason:z.string(),before:z.unknown(),leaseUntil:z.number(),
  desired:z.object({uid:actorIdSchema,displayName:z.string(),role:z.union([roleSchema,z.literal('campus_leader').transform(()=>'volunteer' as const)]),active:z.boolean(),authorizationVersion:z.number().int().positive(),campusIds:z.array(uuidSchema),email:z.string().nullable()})});
export async function accountDetails(db:Firestore,p:Principal|undefined,raw:unknown){const{uid}=z.strictObject({uid:actorIdSchema}).parse(raw);return db.runTransaction(async tx=>{await authorize(db,tx,p,'manage_serving_ones');const profile=await tx.get(db.doc(`profiles/${uid}`));if(!profile.exists)throw new HttpsError('not-found','Account unavailable');const assignments=await tx.get(db.collection(`profiles/${uid}/campuses`).where('active','==',true).limit(101));if(assignments.size>100)throw new HttpsError('resource-exhausted','Too many assignments');return accountDetailsSchema.parse({...directoryRow(uid,profile.data()!),campusIds:assignments.docs.map(d=>d.id),pendingOperationId:profile.data()!.administrationStatus==='pending'?profile.data()!.pendingOperationId:null});});}
export async function manageAccount(db:Firestore,auth:Auth,p:Principal|undefined,raw:unknown){const input=accountCommandSchema.parse(raw),hash=createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const uid=input.action==='create'?`serving-${input.operationId}`:input.uid;if(uid===p?.uid)throw new HttpsError('failed-precondition','Use a different administrator to manage this account');
  // Preflight avoids staging an ordinary duplicate email. Auth/Firestore are a recoverable saga, not one atomic transaction.
  if(input.action==='create'){
    await db.runTransaction(tx=>authorize(db,tx,p,'manage_serving_ones'));
    const existing=await auth.getUserByEmail(input.email).catch(error=>{if(error.code==='auth/user-not-found')return null;throw error;});
    if(existing&&existing.uid!==uid)throw new HttpsError('already-exists','Email already belongs to an account');
  }
  await db.runTransaction(async tx=>{await authorize(db,tx,p,'manage_serving_ones');const operation=await tx.get(db.doc(`admin_operations/${input.operationId}`));
    if(operation.exists){if(operation.data()!.digest!==hash||operation.data()!.actorUid!==p!.uid)throw new HttpsError('already-exists','Operation identifier reused');return;}
    const target=await tx.get(db.doc(`profiles/${uid}`));if(input.action==='create'&&target.exists)throw new HttpsError('already-exists','Account already exists');if(input.action==='update'&&!target.exists)throw new HttpsError('not-found','Account unavailable');
    if(target.data()?.administrationStatus==='pending')throw new HttpsError('failed-precondition','Complete the pending setup first');
    if(input.action==='update'&&target.data()!.authorizationVersion!==input.expectedVersion)throw new HttpsError('aborted','Account changed');
    const oldAssignments=await tx.get(db.collection(`profiles/${uid}/campuses`).limit(101));if(oldAssignments.size>100)throw new HttpsError('resource-exhausted','Too many assignments');
    const campuses=input.campusIds.length?await tx.getAll(...input.campusIds.map(id=>db.doc(`campuses/${id}`))):[];if(campuses.some(c=>c.data()?.active!==true&&!oldAssignments.docs.some(a=>a.id===c.id&&a.data().active===true)))throw new HttpsError('failed-precondition','Assignments require active campuses');
    const version=(target.data()?.authorizationVersion??0)+1;const before=target.exists?{...directoryRow(uid,target.data()!),role:target.data()!.role,campusIds:oldAssignments.docs.filter(d=>d.data().active).map(d=>d.id)}:null;
    const desired={uid,displayName:input.displayName,role:input.role,active:input.active,authorizationVersion:version,campusIds:input.campusIds,email:input.action==='create'?input.email:target.data()?.email??null};
    tx.set(target.ref,{...target.data(),displayName:input.displayName,role:input.role,active:false,authorizationVersion:version,administrationStatus:'pending',pendingOperationId:input.operationId,...(desired.email?{email:desired.email}:{})});
    for(const old of oldAssignments.docs)tx.set(old.ref,{active:input.campusIds.includes(old.id)});for(const id of input.campusIds)tx.set(db.doc(`profiles/${uid}/campuses/${id}`),{active:true});
    tx.create(operation.ref,{kind:'serving_one',actorUid:p!.uid,digest:hash,status:'pending',action:input.action,desired,before,reason:input.reason,leaseUntil:0});
    tx.create(db.doc(`admin_audit/${input.operationId}_staged`),{action:'serving_one_setup_started',entityId:uid,actorUid:p!.uid,reason:input.reason,before,after:{...desired,status:'pending',active:false},recordedAt:FieldValue.serverTimestamp()});
  });
  return finishAccount(db,auth,p,{operationId:input.operationId,...(input.action==='create'?{password:input.password}:{})});
}
export async function finishAccount(db:Firestore,auth:Auth,p:Principal|undefined,raw:unknown){const input=resumeAccountSchema.parse(raw),lease=randomUUID();
  const operation=await db.runTransaction(async tx=>{await authorize(db,tx,p,'manage_serving_ones');const op=await tx.get(db.doc(`admin_operations/${input.operationId}`));const parsed=pendingSchema.safeParse(op.data());if(!parsed.success)throw new HttpsError('not-found','Pending operation unavailable');const d=parsed.data;
    if(d.status==='complete')return{...d,complete:true};if(d.desired.uid===p!.uid)throw new HttpsError('failed-precondition','Use another administrator');
    const profile=await tx.get(db.doc(`profiles/${d.desired.uid}`));if(profile.data()?.pendingOperationId!==input.operationId||profile.data()?.active!==false)throw new HttpsError('aborted','Pending setup changed');
    if(d.leaseUntil>Date.now())throw new HttpsError('aborted','Setup is already running; retry later');
    // Callable timeout is 60 seconds. The lease outlives a terminated attempt.
    tx.update(op.ref,{leaseOwner:lease,leaseUntil:Date.now()+120000});return{...d,complete:false};
  });
  if(operation.complete)return directoryRow(operation.desired.uid,{...operation.desired,administrationStatus:'ready'});
  const desired=operation.desired;
  try{
    let user=await auth.getUser(desired.uid).catch(error=>{if(error.code==='auth/user-not-found')return null;throw error;});
    if(!user){if(operation.action!=='create'||!input.password)throw new HttpsError('failed-precondition','Initial password is required to resume creation');user=await auth.createUser({uid:desired.uid,email:desired.email??undefined,password:input.password,displayName:desired.displayName,disabled:true});}
    if(desired.email&&user.email?.toLowerCase()!==desired.email.toLowerCase())throw new HttpsError('failed-precondition','Account identity mismatch');
    await auth.setCustomUserClaims(desired.uid,{role:desired.role,authorizationVersion:desired.authorizationVersion});
    await auth.updateUser(desired.uid,{displayName:desired.displayName,disabled:!desired.active});
    return await db.runTransaction(async tx=>{await authorize(db,tx,p,'manage_serving_ones');const[op,profile]=await tx.getAll(db.doc(`admin_operations/${input.operationId}`),db.doc(`profiles/${desired.uid}`));
      if(op.data()?.leaseOwner!==lease||profile.data()?.pendingOperationId!==input.operationId)throw new HttpsError('aborted','Setup changed');
      tx.update(profile.ref,{role:desired.role,active:desired.active,administrationStatus:'ready'});const result=directoryRow(desired.uid,{...desired,administrationStatus:'ready'});tx.update(op.ref,{status:'complete',result,leaseUntil:0});
      tx.create(db.doc(`admin_audit/${input.operationId}`),{action:`serving_one_${operation.action==='create'?'created':'updated'}`,actorUid:p!.uid,initiatedBy:operation.actorUid,deviceId:p!.claims.deviceId,entityId:desired.uid,reason:operation.reason,before:operation.before,after:{...result,campusIds:desired.campusIds},recordedAt:FieldValue.serverTimestamp()});return result;
    });
  }catch(error){await db.runTransaction(async tx=>{const op=await tx.get(db.doc(`admin_operations/${input.operationId}`));if(op.data()?.leaseOwner===lease&&op.data()?.status!=='complete')tx.update(op.ref,{leaseUntil:0});}).catch(()=>{});throw error;}
}
