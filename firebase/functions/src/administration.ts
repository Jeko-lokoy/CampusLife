import { createHash } from 'node:crypto';
import { FieldPath,FieldValue,Timestamp,type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { auditQuerySchema,auditPageSchema,campusListQuerySchema,campusPageSchema,campusSchema,canonicalAttendanceSchema,directoryQuerySchema,directoryPageSchema,directoryRowSchema,
  deviceQuerySchema,devicePageSchema,editCampusSchema,meetingStatsSchema,normalizeStudentName,overviewSchema,recordQuerySchema,recordPageSchema,revokeDeviceSchema,uuidSchema } from '@campuslife/shared';
import { authorize,type Principal } from './authorization';
import { writeChanges } from './synchronization';
const digest=(input:unknown)=>createHash('sha256').update(JSON.stringify(input)).digest('hex');
export async function listCampuses(db:Firestore,p:Principal|undefined,raw:unknown){const input=campusListQuerySchema.parse(raw);return db.runTransaction(async tx=>{await authorize(db,tx,p,'manage_campuses');let query=db.collection('campuses').orderBy(FieldPath.documentId());if(input.after)query=query.startAfter(input.after);const page=await tx.get(query.limit(51)),rows=page.docs.slice(0,50);return campusPageSchema.parse({rows:rows.map(r=>r.data()),next:page.size>50?rows.at(-1)!.id:null});});}
export async function editCampus(db:Firestore,p:Principal|undefined,raw:unknown){const input=editCampusSchema.parse(raw),base=`campuses/${input.campusId}`,hash=digest(input);
  return db.runTransaction(async tx=>{await authorize(db,tx,p,'manage_campuses');const[prior,doc,meta]=await tx.getAll(...[`admin_operations/${input.operationId}`,base,`${base}/sync_metadata/current`].map(v=>db.doc(v)));
    if(prior.exists){if(prior.data()!.actorUid!==p!.uid||prior.data()!.digest!==hash)throw new HttpsError('already-exists','Operation reused');return campusSchema.parse(prior.data()!.result);}
    if(!doc.exists)throw new HttpsError('not-found','Campus not found');const before=campusSchema.parse(doc.data());if(before.version!==input.expectedVersion)throw new HttpsError('aborted','Campus changed');
    const after=campusSchema.parse({...before,name:input.name,active:input.active,version:before.version+1,updatedAt:new Date().toISOString()});tx.set(doc.ref,after);
    tx.create(prior.ref,{actorUid:p!.uid,digest:hash,result:after,status:'complete'});tx.create(db.doc(`${base}/audit_logs/${input.operationId}`),{action:'campus_updated',entityId:input.campusId,actorUid:p!.uid,deviceId:p!.claims.deviceId,reason:input.reason,before,after,recordedAt:FieldValue.serverTimestamp()});
    writeChanges(db,tx,base,meta.data()?.lastSequence??0,input.operationId,[base]);return after;
  });
}
export const directoryRow=(uid:string,d:FirebaseFirestore.DocumentData)=>directoryRowSchema.parse({uid,displayName:d.displayName??uid,role:d.role==='campus_leader'?'volunteer':d.role,active:d.active===true,authorizationVersion:d.authorizationVersion,status:d.administrationStatus==='pending'?'pending':'ready'});
export async function listDirectory(db:Firestore,p:Principal|undefined,raw:unknown){const input=directoryQuerySchema.parse(raw);return db.runTransaction(async tx=>{
  await authorize(db,tx,p,input.campusId?'coordinate_serving_ones':'manage_serving_ones',input.campusId);if(input.campusId&&(await tx.get(db.doc(`campuses/${input.campusId}`))).data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');
  let query=db.collection('profiles').orderBy(FieldPath.documentId());if(input.after)query=query.startAfter(input.after);const page=await tx.get(query.limit(26)),rows=page.docs.slice(0,25);
  const assigned=input.campusId&&rows.length?await tx.getAll(...rows.map(row=>db.doc(`profiles/${row.id}/campuses/${input.campusId}`))):null;
  return directoryPageSchema.parse({rows:rows.filter((_,i)=>!assigned||assigned[i].data()?.active===true).map(row=>directoryRow(row.id,row.data())),next:page.size>25?rows.at(-1)!.id:null});
});}
export async function meetingStats(db:Firestore,p:Principal|undefined,raw:unknown){const input=z.strictObject({campusId:uuidSchema,meetingId:uuidSchema}).parse(raw),base=`campuses/${input.campusId}`;
  return db.runTransaction(async tx=>{await authorize(db,tx,p,'view_meeting_records',input.campusId);const[campus,meeting,state]=await tx.getAll(...[base,`${base}/meetings/${input.meetingId}`,`${base}/history_state/current`].map(v=>db.doc(v)));
    if(campus.data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');if(!meeting.exists)throw new HttpsError('not-found','Meeting unavailable');
    if(meeting.data()!.status==='cancelled')return meetingStatsSchema.parse({total:0,studentSaints:0,gospelFriends:0,newOnes:0,returningOnes:0,historyPending:false,cancelled:true});
    const q=db.collection(`${base}/canonical_attendance`).where('meetingId','==',input.meetingId);
    const[total,saints,newOnes,jobs]=await Promise.all([tx.get(q.count()),tx.get(q.where('studentClassificationSnapshot','==','student_saint').count()),tx.get(db.collection(`${base}/history_metadata`).where('firstMeetingId','==',input.meetingId).where('pending','==',false).count()),tx.get(db.collection(`${base}/history_jobs`).count())]);
    const n=total.data().count,s=saints.data().count,first=newOnes.data().count,pending=jobs.data().count>0||(state.data()?.pendingMeetingJobs??0)>0;
    if(s>n||(!pending&&first>n))throw new HttpsError('failed-precondition','History requires reconciliation');
    return meetingStatsSchema.parse({total:n,studentSaints:s,gospelFriends:n-s,newOnes:pending?null:first,returningOnes:pending?null:n-first,historyPending:pending,cancelled:false});
  });
}
export async function listRecords(db:Firestore,p:Principal|undefined,raw:unknown){const input=recordQuerySchema.parse(raw),base=`campuses/${input.campusId}`;
  return db.runTransaction(async tx=>{await authorize(db,tx,p,'view_meeting_records',input.campusId);const[campus,meeting,state]=await tx.getAll(...[base,`${base}/meetings/${input.meetingId}`,`${base}/history_state/current`].map(v=>db.doc(v)));
    if(campus.data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');if(!meeting.exists)throw new HttpsError('not-found','Meeting unavailable');
    let query=db.collection(`${base}/canonical_attendance`).where('meetingId','==',input.meetingId).orderBy('timeIn',input.direction).orderBy(FieldPath.documentId(),input.direction);if(input.after)query=query.startAfter(input.after.time,input.after.id);
    const page=await tx.get(query.limit(51)),rows=page.docs.slice(0,50);const students=rows.length?await tx.getAll(...rows.map(row=>db.doc(`${base}/students/${row.data().studentId}`))):[];
    const histories=rows.length?await tx.getAll(...rows.map(row=>db.doc(`${base}/history_metadata/${row.data().studentId}`))):[];
    const globalPending=(state.data()?.pendingMeetingJobs??0)>0;const result=[];let pending=globalPending;
    for(let i=0;i<rows.length;i++){const record=canonicalAttendanceSchema.parse(rows[i].data()),s=students[i].data(),h=histories[i].data();const unknown=globalPending||!h||h.pending||!h.firstMeetingId;pending||=unknown;
      const classification=unknown?null:h.firstMeetingId===input.meetingId?'first_time' as const:'returning' as const;
      if(input.classification&&record.studentClassificationSnapshot!==input.classification)continue;if(input.attendanceClass&&classification!==input.attendanceClass)continue;
      if(input.grade&&s?.gradeLevel!==input.grade)continue;if(input.prefix&&(!s||!normalizeStudentName(s.fullName).startsWith(normalizeStudentName(input.prefix))))continue;
      result.push({record,studentName:s?.fullName??'Student record unavailable',grade:s?.gradeLevel??'',attendanceClass:classification});}
    const last=rows.at(-1);return recordPageSchema.parse({rows:result,next:page.size>50&&last?{time:last.data().timeIn,id:last.id}:null,historyPending:pending,meetingStatus:meeting.data()!.status,scanned:rows.length});
  });
}
export async function overview(db:Firestore,p:Principal|undefined,raw:unknown){const{campusId}=z.strictObject({campusId:uuidSchema}).parse(raw),base=`campuses/${campusId}`;
  return db.runTransaction(async tx=>{await authorize(db,tx,p,'view_meeting_records',campusId);const[campus,state]=await tx.getAll(db.doc(base),db.doc(`${base}/history_state/current`));if(campus.data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');
    const meetings=await tx.get(db.collection(`${base}/meetings`).orderBy('meetingDate','desc').orderBy(FieldPath.documentId(),'desc').limit(5));const jobs=await tx.get(db.collection(`${base}/history_jobs`).count());const pending=jobs.data().count>0||(state.data()?.pendingMeetingJobs??0)>0;
    let reviews=db.collection(`${base}/sync_observations`).where('status','==','review');if(p!.claims.role==='volunteer')reviews=reviews.where('actorUid','==',p!.uid);const reviewCount=await tx.get(reviews.count());const rows=[];
    for(const doc of meetings.docs){const m=doc.data();if(m.status==='cancelled'){rows.push({meeting:m,stats:{total:0,studentSaints:0,gospelFriends:0,newOnes:0,returningOnes:0,historyPending:false,cancelled:true}});continue;}
      const query=db.collection(`${base}/canonical_attendance`).where('meetingId','==',doc.id);const[total,saints,newCount]=await Promise.all([tx.get(query.count()),tx.get(query.where('studentClassificationSnapshot','==','student_saint').count()),tx.get(db.collection(`${base}/history_metadata`).where('firstMeetingId','==',doc.id).where('pending','==',false).count())]);const n=total.data().count,s=saints.data().count,first=newCount.data().count;
      if(s>n||(!pending&&first>n))throw new HttpsError('failed-precondition','History requires reconciliation');rows.push({meeting:m,stats:{total:n,studentSaints:s,gospelFriends:n-s,newOnes:pending?null:first,returningOnes:pending?null:n-first,historyPending:pending,cancelled:false}});}
    return overviewSchema.parse({meetings:rows,awaitingReview:reviewCount.data().count});
  });
}
function redact(raw:unknown):unknown{if(Array.isArray(raw))return raw.map(redact);if(raw&&typeof raw==='object'){if(raw instanceof Timestamp)return raw.toDate().toISOString();return Object.fromEntries(Object.entries(raw).filter(([key])=>!['qrToken','password','contactNumber','refreshToken','digest'].includes(key)).map(([key,value])=>[key,redact(value)]));}return raw;}
export async function listAudit(db:Firestore,p:Principal|undefined,raw:unknown){const input=auditQuerySchema.parse(raw);return db.runTransaction(async tx=>{await authorize(db,tx,p,'view_audit_logs');const path=input.campusId?`campuses/${input.campusId}/audit_logs`:'admin_audit';let query=db.collection(path).orderBy('recordedAt','desc').orderBy(FieldPath.documentId(),'desc');if(input.before)query=query.startAfter(Timestamp.fromDate(new Date(input.before.at)),input.before.id);
  const page=await tx.get(query.limit(26)),rows=page.docs.slice(0,25),mapped=rows.map(row=>{const d=row.data();return{id:row.id,action:d.action??'Event',actorUid:d.actorUid??'',entityId:d.entityId??'',reason:d.reason??'',at:d.recordedAt.toDate().toISOString(),details:JSON.stringify(redact({before:d.before??null,after:d.after??null}),null,2)};});return auditPageSchema.parse({rows:mapped,next:page.size>25?{at:mapped.at(-1)!.at,id:rows.at(-1)!.id}:null});});}
export async function listDevices(db:Firestore,p:Principal|undefined,raw:unknown){const input=deviceQuerySchema.parse(raw);return db.runTransaction(async tx=>{await authorize(db,tx,p,'manage_serving_ones');let query=db.collection('devices').where('ownerUid','==',input.uid).orderBy(FieldPath.documentId());if(input.after)query=query.startAfter(input.after);const page=await tx.get(query.limit(26)),rows=page.docs.slice(0,25);return devicePageSchema.parse({rows:rows.map(row=>({id:row.id,revoked:row.data().revokedAt!==null,expiresAt:row.data().authorizationExpiresAt.toDate().toISOString()})),next:page.size>25?rows.at(-1)!.id:null});});}
export async function revokeDevice(db:Firestore,p:Principal|undefined,raw:unknown){const input=revokeDeviceSchema.parse(raw),hash=digest(input);return db.runTransaction(async tx=>{await authorize(db,tx,p,'manage_serving_ones');const[prior,device]=await tx.getAll(db.doc(`admin_operations/${input.operationId}`),db.doc(`devices/${input.deviceId}`));
  if(prior.exists){if(prior.data()!.digest!==hash||prior.data()!.actorUid!==p!.uid)throw new HttpsError('already-exists','Operation reused');return{revoked:true};}
  if(!device.exists)throw new HttpsError('not-found','Device unavailable');if(device.data()!.ownerUid===p!.uid)throw new HttpsError('failed-precondition','Use sign out for your own device');
  tx.update(device.ref,{revokedAt:FieldValue.serverTimestamp()});tx.create(prior.ref,{actorUid:p!.uid,digest:hash,status:'complete'});tx.create(db.doc(`admin_audit/${input.operationId}`),{action:'device_revoked',entityId:input.deviceId,actorUid:p!.uid,reason:input.reason,before:{revoked:device.data()!.revokedAt!==null},after:{revoked:true},recordedAt:FieldValue.serverTimestamp()});return{revoked:true};});}
