import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unlinkSync } from 'node:fs';
import { RegistrationQueue,serializedStudentDatabase,type SqlExecutor,type SqlValue } from '@campuslife/student-client';
import { MeetingStore } from '@campuslife/meeting-client';
import { AttendanceStore } from '@campuslife/attendance-client';
import { SessionClient,memoryCredentialStore } from '@campuslife/auth-client';
import { observationEnvelopeSchema,type Meeting,type ScanStudent } from '@campuslife/shared';
import { SyncStore,initialState,synchronize,retryDelay } from '../src/index';
const owner='synthetic-sync-owner',campus='10000000-0000-4000-8000-000000000001',device='40000000-0000-4000-8000-000000000001',at='2026-12-04T04:00:00.000Z';
const student:ScanStudent={id:'20000000-0000-4000-8000-000000000001',campusId:campus,fullName:'Synthetic Sync Student',gradeLevel:'Grade 10',classification:'gospel_friend',qrToken:'A'.repeat(43),active:true,version:1,createdAt:at,updatedAt:at};
const meeting:Meeting={id:'30000000-0000-4000-8000-000000000001',campusId:campus,title:'Synthetic Sync Meeting',meetingDate:'2026-12-04',status:'open',createdBy:owner,version:1,createdAt:at,updatedAt:at};
async function open(filename=':memory:',failCheckpoint=false){const sql=new DatabaseSync(filename);sql.exec('PRAGMA foreign_keys=ON');const executor:SqlExecutor={run:async(query,...p:SqlValue[])=>{if(failCheckpoint&&query.startsWith('INSERT INTO sync_state'))throw Error('Interrupted checkpoint');sql.prepare(query).run(...p);},all:async<T>(query:string,...p:SqlValue[])=>sql.prepare(query).all(...p) as T[]};
  const db=serializedStudentDatabase(executor,async query=>{sql.exec(query);});const registrations=new RegistrationQueue(db),meetings=new MeetingStore(db),attendance=new AttendanceStore(db);await registrations.initialize();await meetings.initialize();await attendance.initialize();return{sql,db,store:new SyncStore(db),registrations,meetings,attendance};}
async function capture(o:Awaited<ReturnType<typeof open>>,provisional=false){
  if(!provisional){await o.attendance.cache(owner,campus,[student]);await o.meetings.cache(owner,[meeting]);await o.meetings.select(owner,{meeting,provisional:false});}
  const operationId=randomUUID();await o.attendance.capture({owner,campusId:campus,expectedMeetingId:meeting.id,deviceId:device,payload:'CL1:'+student.qrToken,recordId:randomUUID(),operationId,observedAt:at,authorizationIssuedAt:Date.parse(at),authorized:()=>true});return(await o.store.pending(owner,campus))[0];}
test('cache data and checkpoint commit atomically, remain scoped and survive reopening',async()=>{const filename=join(tmpdir(),'campuslife-sync-'+randomUUID()+'.db');let o=await open(filename);
  try{await o.store.apply(owner,campus,[{kind:'student',value:student}],{...initialState,checkpoint:5});o.sql.close();o=await open(filename);assert.equal((await o.store.state(owner,campus)).checkpoint,5);assert.equal((await o.store.state('other',campus)).checkpoint,0);
    await assert.rejects(o.store.apply(owner,campus,[{kind:'student',value:{...student,campusId:meeting.id}}],{...initialState,checkpoint:6}));assert.equal((await o.store.state(owner,campus)).checkpoint,5);
  }finally{o.sql.close();unlinkSync(filename);}
  const broken=await open(':memory:',true);try{await assert.rejects(broken.store.apply(owner,campus,[{kind:'student',value:student}],{...initialState,checkpoint:3}));assert.equal(broken.sql.prepare('SELECT COUNT(*) AS n FROM scan_students').get()?.n,0);}finally{broken.sql.close();}
});
test('delivery is validated and monotonic, preserves outbox and reset preserves unsynchronized observations',async()=>{const o=await open();try{const e=await capture(o);const r={operationId:e.operationId,recordId:e.attendance.id,canonicalMeetingId:meeting.id,status:'review' as const,version:1,reason:'Review required'};
  await assert.rejects(o.store.acknowledge(owner,campus,e,meeting.id,{...r,recordId:randomUUID()}));assert.equal((await o.store.pending(owner,campus)).length,1);await o.store.acknowledge(owner,campus,e,meeting.id,r);assert.equal((await o.store.pending(owner,campus)).length,0);
  await o.store.apply(owner,campus,[{kind:'observation',value:{...r,status:'accepted',version:2}}],initialState);await o.store.acknowledge(owner,campus,e,meeting.id,r);assert.equal((await o.store.status(owner,campus)).accepted,1);
  assert.equal((await o.attendance.summary(owner,campus,meeting.id)).totalGathered,1); // Receipt may precede the canonical record's download page.
  await o.store.reset(owner,campus);assert.equal(o.sql.prepare('SELECT COUNT(*) AS n FROM attendance_outbox').get()?.n,1);assert.equal(o.sql.prepare('SELECT COUNT(*) AS n FROM local_attendance').get()?.n,1);
}finally{o.sql.close();}});
test('canonical download prevents recapture, monotonic cache versions and retry backoff are bounded',async()=>{const o=await open();try{const e=await capture(o);const canonical={...e.attendance,receivedAt:at,version:2,winningObservationId:e.operationId};
  await o.store.apply(owner,campus,[{kind:'attendance',value:canonical},{kind:'history',value:{studentId:student.id,version:2,pending:false,firstMeetingId:meeting.id}}],initialState);
  await o.store.apply(owner,campus,[{kind:'attendance',value:{...canonical,version:1}}],initialState);assert.equal(o.sql.prepare('SELECT version FROM remote_attendance').get()?.version,2);assert.equal((await o.attendance.summary(owner,campus,meeting.id)).totalGathered,1);
  for(const attempt of [0,1,5,100])assert.ok(retryDelay(attempt)>=2000&&retryDelay(attempt)<=60000);
}finally{o.sql.close();}});
test('downloaded earlier history informs local classification and remote-only attendance blocks duplicates',async()=>{const o=await open();try{
  await o.attendance.cache(owner,campus,[student]);const earlier={...meeting,id:randomUUID(),meetingDate:'2026-12-03'};await o.meetings.cache(owner,[meeting,earlier]);await o.meetings.select(owner,{meeting,provisional:false});
  const canonical={id:randomUUID(),campusId:campus,meetingId:earlier.id,studentId:student.id,meetingDate:earlier.meetingDate,meetingStatus:'open' as const,status:'present' as const,studentClassificationSnapshot:'gospel_friend' as const,timeIn:'2026-12-03T04:00:00.000Z',observedDeviceTime:'2026-12-03T04:00:00.000Z',receivedAt:at,deviceId:device,voidedAt:null,version:1,winningObservationId:randomUUID()};
  await o.store.apply(owner,campus,[{kind:'attendance',value:canonical}],initialState);
  const input={owner,campusId:campus,expectedMeetingId:meeting.id,deviceId:device,payload:'CL1:'+student.qrToken,recordId:randomUUID(),operationId:randomUUID(),observedAt:at,authorizationIssuedAt:Date.parse(at),authorized:()=>true};
  const result=await o.attendance.capture(input);assert.equal(result.status==='saved'&&result.classification,'returning');await o.meetings.select(owner,{meeting:earlier,provisional:false});assert.equal((await o.attendance.capture({...input,expectedMeetingId:earlier.id})).status,'duplicate');
}finally{o.sql.close();}});
test('attendance v1 migration preserves original pending payload bytes and record identity',async()=>{const o=await open();try{
  const e=await capture(o),original=o.sql.prepare('SELECT payload FROM attendance_outbox').get()?.payload;
  for(const table of ['attendance_delivery','remote_attendance','remote_history','sync_state','sync_issues'])o.sql.exec(`DROP TABLE ${table}`);
  o.sql.exec('DELETE FROM attendance_local_schema; INSERT INTO attendance_local_schema VALUES(1)');await o.attendance.initialize();
  assert.equal(o.sql.prepare('SELECT version FROM attendance_local_schema').get()?.version,2);assert.equal(o.sql.prepare('SELECT payload FROM attendance_outbox').get()?.payload,original);assert.equal((await o.store.pending(owner,campus))[0].operationId,e.operationId);
}finally{o.sql.close();}});
test('real worker orders dependencies and retries a lost response with the same operation without duplicate server observations',async()=>{const o=await open();try{
  const registration={action:'register' as const,operationId:randomUUID(),campusId:campus,originDeviceId:device,observedAt:at,acknowledgeDuplicate:false,qrToken:student.qrToken,student:{id:student.id,campusId:campus,fullName:student.fullName,gradeLevel:student.gradeLevel,classification:student.classification,brotherSister:'brother' as const}};
  await o.registrations.save(owner,registration);const setup={action:'create' as const,operationId:randomUUID(),campusId:campus,originDeviceId:device,observedAt:at,meeting:{id:meeting.id,campusId:campus,title:meeting.title,meetingDate:meeting.meetingDate}};await o.meetings.saveDraft(owner,setup);await o.meetings.select(owner,{meeting,provisional:true});await capture(o,true);
  const calls:string[]=[],server=new Map<string,unknown>();let lose=true;const issuedAt=Date.now(),grant={userId:owner,deviceId:device,role:'volunteer',authorizationVersion:1,campuses:[{id:campus,name:'Synthetic Campus'}],issuedAt,expiresAt:issuedAt+86400000};
  const transport:typeof fetch=async(input,init)=>{const url=String(input),body=JSON.parse(String(init?.body??'{}')),data=body.data;let result:unknown;
    if(url.includes('signInWith'))return Response.json({idToken:'synthetic',refreshToken:'synthetic'});
    if(url.includes('enrollSession'))result={grant,customToken:'synthetic'};else if(url.includes('/securetoken'))return Response.json({id_token:'synthetic',refresh_token:'synthetic',user_id:owner});else if(url.includes('refreshSession'))result={grant};
    else if(url.includes('studentCommandCall')){calls.push('student');const{qrToken:ignored,...view}=student;void ignored;result={status:'saved',student:view};}
    else if(url.includes('meetingCommandCall')){calls.push('meeting');result={status:'saved',meeting};}
    else if(url.includes('uploadObservationCall')){calls.push('attendance');const e=observationEnvelopeSchema.parse(data.envelope);if(!server.has(e.operationId))server.set(e.operationId,{operationId:e.operationId,recordId:e.attendance.id,canonicalMeetingId:data.canonicalMeetingId,status:'review',version:1,reason:'Review required'});if(lose){lose=false;throw new TypeError('Lost committed response');}result=server.get(e.operationId);}
    else if(url.includes('processHistoryJobCall'))result={worked:false};else if(url.includes('bootstrapPageCall')){calls.push('bootstrap:'+data.kind);result={items:[],next:null,base:0,historyPending:false};}else if(url.includes('pullChangesCall'))result={items:[],through:0,hasMore:false,historyPending:false,resetRequired:false};else throw Error('Unexpected request');return Response.json({result});};
  const client=new SessionClient({projectId:'demo-campuslife',useEmulators:'true',host:'127.0.0.1',authPort:'9099',firestorePort:'8080',functionsPort:'5001',region:'us-central1'},memoryCredentialStore(),true,transport);await client.signIn('synthetic@example.invalid','test');
  await assert.rejects(synchronize(client,o.store,owner,campus,true));assert.equal((await o.store.pending(owner,campus)).length,1);assert.ok((await o.store.state(owner,campus)).attempt>0);
  await Promise.all([synchronize(client,o.store,owner,campus,true),synchronize(client,o.store,owner,campus,true)]);assert.equal(server.size,1);assert.equal((await o.store.pending(owner,campus)).length,0);assert.deepEqual(calls.slice(0,3),['student','meeting','attendance']);assert.ok(calls.includes('bootstrap:sync_observations'));assert.equal((await o.store.status(owner,campus)).review,1);
}finally{o.sql.close();}});
