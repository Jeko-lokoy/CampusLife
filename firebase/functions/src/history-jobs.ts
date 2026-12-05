import { randomUUID } from 'node:crypto';
import { FieldPath,type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { uuidSchema } from '@campuslife/shared';
import { HttpsError } from 'firebase-functions/v2/https';
import { authorize,type Principal } from './authorization';
import { writeChanges } from './synchronization';
export async function processHistoryJob(db:Firestore,principal:Principal|undefined,raw:unknown){const{campusId}=z.strictObject({campusId:uuidSchema}).parse(raw),base=`campuses/${campusId}`,operationId=randomUUID();
  return db.runTransaction(async tx=>{await authorize(db,tx,principal,'synchronize',campusId);
    const[campus,metadata,state]=await tx.getAll(...[base,`${base}/sync_metadata/current`,`${base}/history_state/current`].map(p=>db.doc(p)));
    if(campus.data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');
    const meetingJobs=await tx.get(db.collection(`${base}/meeting_history_jobs`).orderBy(FieldPath.documentId()).limit(1));
    const meetingJob=meetingJobs.docs[0];
    if(meetingJob){let query=db.collection(`${base}/meetings/${meetingJob.id}/attendance`).orderBy(FieldPath.documentId());if(meetingJob.data().after)query=query.startAfter(meetingJob.data().after);
      const page=await tx.get(query.limit(51)),rows=page.docs.slice(0,50);const histories=rows.length?await tx.getAll(...rows.map(row=>db.doc(`${base}/history_metadata/${row.id}`))):[];
      const paths=[];for(let i=0;i<rows.length;i++){const studentId=rows[i].id,version=(histories[i].data()?.version??0)+1;const path=`${base}/history_metadata/${studentId}`;
        tx.set(db.doc(path),{studentId,version,pending:true,firstMeetingId:null});tx.set(db.doc(`${base}/history_jobs/${studentId}`),{version,after:null});paths.push(path);}
      if(page.size>50)tx.update(meetingJob.ref,{after:rows.at(-1)!.id});else{tx.delete(meetingJob.ref);tx.set(db.doc(`${base}/history_state/current`),{pendingMeetingJobs:Math.max(0,(state.data()?.pendingMeetingJobs??0)-1)});paths.push(`${base}/history_state/current`);}
      writeChanges(db,tx,base,metadata.data()?.lastSequence??0,operationId,paths);return{worked:true};
    }
    const jobs=await tx.get(db.collection(`${base}/history_jobs`).orderBy(FieldPath.documentId()).limit(1)),job=jobs.docs[0];if(!job)return{worked:false};
    const hist=await tx.get(db.doc(`${base}/history_metadata/${job.id}`));let query=db.collection(`${base}/attendance_students/${job.id}/meetings`).orderBy('meetingDate').orderBy(FieldPath.documentId());
    if(job.data().after)query=query.startAfter(job.data().after.date,job.data().after.id);const page=await tx.get(query.limit(51)),rows=page.docs.slice(0,50);
    const meetings=rows.length?await tx.getAll(...rows.map(row=>db.doc(`${base}/meetings/${row.id}`))):[];
    const index=meetings.findIndex(m=>m.exists&&m.data()!.status!=='cancelled');
    if(index<0&&page.size>50){const last=rows.at(-1)!;tx.update(job.ref,{after:{date:last.data().meetingDate,id:last.id}});return{worked:true};}
    const path=hist.ref.path;tx.set(hist.ref,{studentId:job.id,version:(hist.data()?.version??0)+1,pending:false,firstMeetingId:index>=0?rows[index].id:null});tx.delete(job.ref);
    writeChanges(db,tx,base,metadata.data()?.lastSequence??0,operationId,[path]);return{worked:true};
  });
}
