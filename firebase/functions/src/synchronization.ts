import { createHash } from 'node:crypto';
import { FieldPath,FieldValue,type Firestore,type Transaction } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { bootstrapQuerySchema,canonicalAttendanceSchema,historyStateSchema,meetingSchema,observationReceiptSchema,pullQuerySchema,
  reviewListQuerySchema,reviewObservationSchema,scanStudentSchema,syncItemSchema,toManilaMeetingDate,uploadObservationSchema,type SyncItem } from '@campuslife/shared';
import { authorize,type Principal } from './authorization';
import { attendancePath,meetingSlotPath } from './paths';
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const receipt=(id:string,data:FirebaseFirestore.DocumentData)=>observationReceiptSchema.parse({operationId:id,recordId:data.envelope.attendance.id,canonicalMeetingId:data.canonicalMeetingId,status:data.status,version:data.version,reason:data.reason});
export function writeChanges(db:Firestore,tx:Transaction,base:string,last:number,operationId:string,paths:string[]){
  paths.forEach((path,i)=>tx.create(db.doc(`${base}/sync_changes/${operationId}_${i}`),{sequence:last+i+1,entityPath:path,schemaVersion:1,committedAt:FieldValue.serverTimestamp()}));
  tx.set(db.doc(`${base}/sync_metadata/current`),{lastSequence:last+paths.length,schemaVersion:1},{merge:true});
}
export async function uploadObservation(db:Firestore,principal:Principal|undefined,raw:unknown){
  const parsed=uploadObservationSchema.safeParse(raw);if(!parsed.success)throw new HttpsError('invalid-argument','Invalid observation');
  const input=parsed.data,e=input.envelope,a=e.attendance,base=`campuses/${a.campusId}`,digest=hash(input);
  return db.runTransaction(async tx=>{
    await authorize(db,tx,principal,'synchronize',a.campusId);if(e.actorUid!==principal!.uid)throw new HttpsError('permission-denied','Observation owner mismatch');
    const refs=[`${base}`,`${base}/processed_sync_operations/${e.operationId}`,`devices/${a.deviceId}`,`${base}/students/${a.studentId}`,`${base}/meetings/${input.canonicalMeetingId}`,meetingSlotPath(a.campusId,a.meetingDate),`${base}/sync_metadata/current`];
    const [campus,prior,origin,student,meeting,slot,metadata]=await tx.getAll(...refs.map(path=>db.doc(path)));
    if(campus.data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');
    if(prior.exists){if(prior.data()!.actorUid!==principal!.uid||prior.data()!.digest!==digest)throw new HttpsError('already-exists','Operation identifier reused');return observationReceiptSchema.parse(prior.data()!.result);}
    if(origin.data()?.ownerUid!==principal!.uid)throw new HttpsError('permission-denied','Capture device owner mismatch');
    if(!student.exists||!meeting.exists)throw new HttpsError('failed-precondition','Upload dependencies first');
    if(student.data()!.campusId!==a.campusId||meeting.data()!.campusId!==a.campusId||meeting.data()!.meetingDate!==a.meetingDate||slot.data()?.meetingId!==input.canonicalMeetingId)
      throw new HttpsError('failed-precondition','Canonical meeting or student scope mismatch');
    const observation={envelope:e,actorUid:principal!.uid,canonicalMeetingId:input.canonicalMeetingId,status:'review',version:1,reason:'Untrusted device time; Campus Serving One review required.',receivedAt:new Date().toISOString()};
    const result=receipt(e.operationId,observation);const observationPath=`${base}/sync_observations/${e.operationId}`;
    tx.create(db.doc(observationPath),observation);
    tx.create(db.doc(`${base}/processed_sync_operations/${e.operationId}`),{actorUid:principal!.uid,deviceId:a.deviceId,digest,result,committedAt:FieldValue.serverTimestamp()});
    tx.create(db.doc(`${base}/audit_logs/${e.operationId}`),{action:'observation_uploaded',actorUid:principal!.uid,deviceId:principal!.claims.deviceId,originDeviceId:a.deviceId,entityId:a.studentId,before:null,after:result,recordedAt:FieldValue.serverTimestamp()});
    writeChanges(db,tx,base,metadata.data()?.lastSequence??0,e.operationId,[observationPath]);return result;
  });
}
export async function reviewObservation(db:Firestore,principal:Principal|undefined,raw:unknown){
  const parsed=reviewObservationSchema.safeParse(raw);if(!parsed.success)throw new HttpsError('invalid-argument','Invalid review');
  const input=parsed.data,base=`campuses/${input.campusId}`,digest=hash(input);
  return db.runTransaction(async tx=>{
    await authorize(db,tx,principal,'correct_attendance',input.campusId);
    const [campus,prior,observation,metadata]=await tx.getAll(...[base,`${base}/processed_sync_operations/${input.operationId}`,`${base}/sync_observations/${input.observationId}`,`${base}/sync_metadata/current`].map(p=>db.doc(p)));
    if(campus.data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');
    if(prior.exists){if(prior.data()!.actorUid!==principal!.uid||prior.data()!.digest!==digest)throw new HttpsError('already-exists','Operation reused');return observationReceiptSchema.parse(prior.data()!.result);}
    const before=observation.data();if(!before)throw new HttpsError('not-found','Observation unavailable');
    if(before.status!=='review'||before.version!==input.expectedVersion)throw new HttpsError('aborted','Observation changed');
    const e=uploadObservationSchema.shape.envelope.parse(before.envelope),a=e.attendance;
    if(a.campusId!==input.campusId)throw new HttpsError('permission-denied','Campus mismatch');
    const paths=[observation.ref.path];let canonical:ReturnType<typeof canonicalAttendanceSchema.parse>|null=null;
    let canonicalBefore:ReturnType<typeof canonicalAttendanceSchema.parse>|null=null;
    let canonicalRef:FirebaseFirestore.DocumentReference|undefined,flatRef:FirebaseFirestore.DocumentReference|undefined;
    let historyVersion=0,first=false;
    if(input.decision==='accept'){
      if(Date.parse(input.timeIn)>Date.now()||toManilaMeetingDate(input.timeIn)!==a.meetingDate)throw new HttpsError('invalid-argument','Approved time must be within the meeting Manila date and not in the future');
      canonicalRef=db.doc(attendancePath(input.campusId,before.canonicalMeetingId,a.studentId));flatRef=db.doc(`${base}/canonical_attendance/${before.canonicalMeetingId}_${a.studentId}`);
      const [meeting,student,token,origin,existing,hist,dependency]=await tx.getAll(...[`${base}/meetings/${before.canonicalMeetingId}`,`${base}/students/${a.studentId}`,`qr_tokens/${createHash('sha256').update(e.studentSnapshot.qrToken).digest('hex')}`,`devices/${a.deviceId}`,canonicalRef.path,`${base}/history_metadata/${a.studentId}`,`${base}/processed_sync_operations/${e.registrationOperationId??'no-registration'}`].map(p=>db.doc(p)));
      if(!meeting.exists||meeting.data()!.status==='cancelled'||meeting.data()!.meetingDate!==a.meetingDate||meeting.data()!.campusId!==input.campusId)throw new HttpsError('failed-precondition','Meeting is cancelled or mismatched');
      const s=student.data(),t=token.data(),o=origin.data(),time=Date.parse(input.timeIn);
      if(!s||s.campusId!==input.campusId||t?.studentId!==a.studentId||t.campusId!==input.campusId||o?.ownerUid!==e.actorUid)throw new HttpsError('failed-precondition','Student, token or device evidence mismatch');
      if((!s.active&&time>=Date.parse(s.updatedAt))||(t.revokedAt&&time>=t.revokedAt.toMillis())||(o.revokedAt&&time>=o.revokedAt.toMillis()))throw new HttpsError('failed-precondition','Capture is after archive or revocation');
      const events=await tx.get(db.collection(`${base}/students/${a.studentId}/classification_history`).where('effectiveAt','<=',input.timeIn).orderBy('effectiveAt','desc').orderBy('studentVersion','desc').limit(1));
      let classification=events.docs[0]?.data().classification;
      if(!classification){const initial=await tx.get(db.collection(`${base}/students/${a.studentId}/classification_history`).orderBy('studentVersion').limit(1));
        if(!e.registrationOperationId||dependency.data()?.actorUid!==e.actorUid||dependency.data()?.result?.id!==a.studentId)throw new HttpsError('failed-precondition','No verified historical classification');classification=initial.docs[0]?.data().classification;}
      if(classification!==input.classification)throw new HttpsError('failed-precondition','Classification differs from verified history');
      first=!existing.exists;historyVersion=(hist.data()?.version??0)+1;
      const previous=existing.exists?canonicalAttendanceSchema.parse(existing.data()):null;
      canonicalBefore=previous;
      const wins=!previous||input.timeIn<previous.timeIn||(input.timeIn===previous.timeIn&&input.observationId<previous.winningObservationId);
      if(wins){canonical=canonicalAttendanceSchema.parse({...a,id:previous?.id??a.id,meetingId:before.canonicalMeetingId,meetingStatus:meeting.data()!.status,
        timeIn:input.timeIn,receivedAt:before.receivedAt,studentClassificationSnapshot:classification,version:(previous?.version??0)+1,winningObservationId:input.observationId});}
    }
    const after={...before,status:input.decision==='accept'?'accepted':'rejected',version:before.version+1,reason:input.reason,reviewedBy:principal!.uid,reviewedAt:new Date().toISOString(),
      ...(input.decision==='accept'?{approvedTimeIn:input.timeIn,approvedClassification:input.classification}:{})};
    const result=receipt(input.observationId,after);tx.set(observation.ref,after);
    if(canonical&&canonicalRef&&flatRef){tx.set(canonicalRef,canonical);tx.set(flatRef,canonical);paths.push(flatRef.path);}
    if(first){const historyPath=`${base}/history_metadata/${a.studentId}`;tx.set(db.doc(`${base}/attendance_students/${a.studentId}/meetings/${before.canonicalMeetingId}`),{meetingDate:a.meetingDate,meetingId:before.canonicalMeetingId});
      tx.set(db.doc(historyPath),{studentId:a.studentId,version:historyVersion,pending:true,firstMeetingId:null});tx.set(db.doc(`${base}/history_jobs/${a.studentId}`),{version:historyVersion,after:null});paths.push(historyPath);}
    tx.create(db.doc(`${base}/processed_sync_operations/${input.operationId}`),{actorUid:principal!.uid,digest,result,committedAt:FieldValue.serverTimestamp()});
    tx.create(db.doc(`${base}/audit_logs/${input.operationId}`),{action:`observation_${input.decision}`,actorUid:principal!.uid,deviceId:principal!.claims.deviceId,entityId:a.studentId,
      before:{observation:before,attendance:canonicalBefore},after:{observation:after,attendance:canonical??canonicalBefore},reason:input.reason,recordedAt:FieldValue.serverTimestamp()});
    writeChanges(db,tx,base,metadata.data()?.lastSequence??0,input.operationId,paths);return result;
  });
}
async function itemFor(db:Firestore,tx:Transaction,path:string,base:string,principal:Principal):Promise<SyncItem>{
  if(path===base)return{kind:'noop'};if(!path.startsWith(base+'/'))throw new HttpsError('failed-precondition','Invalid change scope');
  const parts=path.slice(base.length+1).split('/');if(parts.length!==2)return{kind:'noop'};
  const doc=await tx.get(db.doc(path));if(!doc.exists)throw new HttpsError('failed-precondition','Change target missing; rebuild required');const d=doc.data()!;
  switch(parts[0]){case 'students':return{kind:'student',value:scanStudentSchema.parse(Object.fromEntries(Object.entries(d).filter(([key])=>key!=='contactNumber'&&key!=='normalizedName')))};
    case 'meetings':return{kind:'meeting',value:meetingSchema.parse(d)};
    case 'canonical_attendance':return{kind:'attendance',value:canonicalAttendanceSchema.parse(d)};
    case 'history_metadata':return{kind:'history',value:historyStateSchema.parse(d)};
    case 'sync_observations':return d.actorUid===principal.uid?{kind:'observation',value:receipt(doc.id,d)}:{kind:'noop'};
    default:return{kind:'noop'};}
}
export async function pullChanges(db:Firestore,principal:Principal|undefined,raw:unknown){const input=pullQuerySchema.parse(raw),base=`campuses/${input.campusId}`;
  return db.runTransaction(async tx=>{await authorize(db,tx,principal,'synchronize',input.campusId);
    const[campus,meta,state]=await tx.getAll(...[base,`${base}/sync_metadata/current`,`${base}/history_state/current`].map(p=>db.doc(p)));
    if(campus.data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');
    const historyPending=(state.data()?.pendingMeetingJobs??0)>0;
    if(input.after<(meta.data()?.minRetainedSequence??0))return{items:[],through:input.after,hasMore:false,historyPending,resetRequired:true};
    if(input.after>(meta.data()?.lastSequence??0))throw new HttpsError('failed-precondition','Checkpoint ahead of server');
    const page=await tx.get(db.collection(`${base}/sync_changes`).where('sequence','>',input.after).orderBy('sequence').limit(51));const rows=page.docs.slice(0,50),items=[];
    let through=input.after;for(const row of rows){if(row.data().sequence!==through+1)throw new HttpsError('failed-precondition','Change history gap; rebuild required');items.push(syncItemSchema.parse(await itemFor(db,tx,row.data().entityPath,base,principal!)));through=row.data().sequence;}
    return{items,through,hasMore:page.size>50,historyPending,resetRequired:false};
  });
}
export async function bootstrapPage(db:Firestore,principal:Principal|undefined,raw:unknown){const input=bootstrapQuerySchema.parse(raw),base=`campuses/${input.campusId}`;
  return db.runTransaction(async tx=>{await authorize(db,tx,principal,'synchronize',input.campusId);const[campus,metadata,state]=await tx.getAll(...[base,`${base}/sync_metadata/current`,`${base}/history_state/current`].map(p=>db.doc(p)));
    if(campus.data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');const baseSequence=input.base??metadata.data()?.lastSequence??0;
    if(baseSequence>(metadata.data()?.lastSequence??0))throw new HttpsError('invalid-argument','Invalid bootstrap base');
    let query=db.collection(`${base}/${input.kind}`).orderBy(FieldPath.documentId());if(input.kind==='sync_observations')query=query.where('actorUid','==',principal!.uid);if(input.after)query=query.startAfter(input.after);
    const page=await tx.get(query.limit(51)),rows=page.docs.slice(0,50),items=[];for(const row of rows)items.push(await itemFor(db,tx,row.ref.path,base,principal!));
    return{items,next:page.size>50?rows.at(-1)!.id:null,base:baseSequence,historyPending:(state.data()?.pendingMeetingJobs??0)>0};
  });
}
export async function listTimeReviews(db:Firestore,principal:Principal|undefined,raw:unknown){const input=reviewListQuerySchema.parse(raw),base=`campuses/${input.campusId}`;
  return db.runTransaction(async tx=>{await authorize(db,tx,principal,'correct_attendance',input.campusId);if((await tx.get(db.doc(base))).data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');
    let query=db.collection(`${base}/sync_observations`).where('status','==','review').orderBy(FieldPath.documentId());if(input.after)query=query.startAfter(input.after);const page=await tx.get(query.limit(26)),rows=page.docs.slice(0,25);
    return{rows:rows.map(row=>{const d=row.data(),e=uploadObservationSchema.shape.envelope.parse(d.envelope);return{id:row.id,version:d.version,studentName:e.studentSnapshot.fullName,studentId:e.attendance.studentId,meetingId:d.canonicalMeetingId,meetingDate:e.attendance.meetingDate,observedAt:e.attendance.observedDeviceTime,classification:e.studentSnapshot.classification,reason:d.reason};}),next:page.size>25?rows.at(-1)!.id:null};
  });
}
