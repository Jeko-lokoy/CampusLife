import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { unlinkSync } from 'node:fs';
import { RegistrationQueue,serializedStudentDatabase,type SqlExecutor,type SqlValue } from '@campuslife/student-client';
import { MeetingStore } from '@campuslife/meeting-client';
import { type Meeting,type ScanStudent,type RegistrationCommand } from '@campuslife/shared';
import { AttendanceStore,type CaptureInput } from '../src/index';
const campusId='10000000-0000-4000-8000-000000000001',otherCampus='10000000-0000-4000-8000-000000000002';
const owner='synthetic-owner',at='2026-12-04T04:00:00.000Z';
const student:ScanStudent={id:'20000000-0000-4000-8000-000000000001',campusId,fullName:'Synthetic Scanner Student',gradeLevel:'Grade 10',classification:'gospel_friend',qrToken:'A'.repeat(43),active:true,version:1,createdAt:at,updatedAt:at};
const meeting:Meeting={id:'30000000-0000-4000-8000-000000000001',campusId,title:'Synthetic Scanner Meeting',meetingDate:'2026-12-04',status:'open',createdBy:owner,version:1,createdAt:at,updatedAt:at};
const capture=(overrides:Partial<CaptureInput>={}):CaptureInput=>({owner,campusId,expectedMeetingId:meeting.id,deviceId:'40000000-0000-4000-8000-000000000001',payload:'CL1:'+student.qrToken,recordId:randomUUID(),operationId:randomUUID(),observedAt:at,authorizationIssuedAt:Date.parse(at),authorized:()=>true,...overrides});
async function open(filename=':memory:',failOutbox=false){const sql=new DatabaseSync(filename);sql.exec('PRAGMA foreign_keys=ON');
  const executor:SqlExecutor={run:async(query,...values:SqlValue[])=>{if(failOutbox&&query.startsWith('INSERT INTO attendance_outbox'))throw Error('Interrupted outbox');sql.prepare(query).run(...values);},
    all:async<T>(query:string,...values:SqlValue[])=>sql.prepare(query).all(...values) as T[]};
  const db=serializedStudentDatabase(executor,async query=>{sql.exec(query);});const registration=new RegistrationQueue(db);await registration.initialize();
  const meetings=new MeetingStore(db);await meetings.initialize();const store=new AttendanceStore(db);await store.initialize();
  return{sql,store,meetings,registration};}
async function ready(o:Awaited<ReturnType<typeof open>>,m=meeting){await o.store.cache(owner,campusId,[student]);await o.meetings.cache(owner,[m]);await o.meetings.select(owner,{meeting:m,provisional:false});}
test('offline capture commits once under concurrent callbacks with immutable membership snapshot and pending operation',async()=>{
  const o=await open();try{await ready(o);const results=await Promise.all([o.store.capture(capture()),o.store.capture(capture())]);assert.deepEqual(results.map(r=>r.status).sort(),['duplicate','saved']);
    const saved=results.find(r=>r.status==='saved');assert.ok(saved&&saved.status==='saved');assert.equal(saved.classification,'first_time');assert.equal(saved.provisional,true);
    assert.equal(o.sql.prepare('SELECT COUNT(*) AS n FROM attendance_outbox').get()?.n,1);
    assert.deepEqual(await o.store.readiness(owner,campusId),{cachedStudents:1,pendingOperations:1});assert.deepEqual(await o.store.readiness('other',campusId),{cachedStudents:0,pendingOperations:0});
    await o.store.cache(owner,campusId,[{...student,classification:'student_saint',version:2}]);const summary=await o.store.summary(owner,campusId,meeting.id);assert.equal(summary.totalGathered,1);assert.equal(summary.gospelFriends,1);assert.equal(summary.studentSaints,0);
    const pending=JSON.parse(o.sql.prepare('SELECT payload FROM attendance_outbox').get()?.payload as string);assert.equal(pending.clockTrusted,false);assert.equal(pending.attendance.receivedAt,null);assert.equal(pending.studentSnapshot.classification,'gospel_friend');
  }finally{o.sql.close();}
});
test('outbox failure rolls back attendance and supports a safe retry after reopening',async()=>{
  const filename=join(tmpdir(),'campuslife-attendance-'+randomUUID()+'.db');let o=await open(filename,true);
  try{await ready(o);await assert.rejects(o.store.capture(capture()));assert.equal(o.sql.prepare('SELECT COUNT(*) AS n FROM local_attendance').get()?.n,0);
    o.sql.close();o=await open(filename);assert.equal((await o.store.capture(capture())).status,'saved');o.sql.close();o=await open(filename);
    assert.equal((await o.store.capture(capture())).status,'duplicate');assert.equal((await o.store.summary(owner,campusId,meeting.id)).totalGathered,1);
    assert.equal((await o.store.recent(owner,campusId,meeting.id))[0].name,student.fullName);assert.deepEqual(await o.store.recent('other',campusId,meeting.id),[]);
  }finally{o.sql.close();unlinkSync(filename);}
});
test('invalid, unknown, wrong-campus, inactive, closed and expired authorization never create attendance',async()=>{
  const o=await open();try{await ready(o);assert.equal((await o.store.capture(capture({payload:'CLM1:setup'}))).status,'invalid');
    assert.equal((await o.store.capture(capture({payload:'CL1:'+'B'.repeat(42)+'A'}))).status,'unknown');assert.equal((await o.store.capture(capture({authorized:()=>false}))).status,'deniedAccess');assert.equal((await o.store.capture(capture({expectedMeetingId:randomUUID()}))).status,'closed');
    let checks=0;assert.equal((await o.store.capture(capture({authorized:()=>++checks===1}))).status,'deniedAccess');
    await o.store.cache(owner,otherCampus,[{...student,campusId:otherCampus,qrToken:'C'.repeat(42)+'A'}]);assert.equal((await o.store.capture(capture({payload:'CL1:'+'C'.repeat(42)+'A'}))).status,'wrong_campus');
    await o.store.cache(owner,campusId,[{...student,active:false,version:2}]);assert.equal((await o.store.capture(capture())).status,'inactive');
    await o.meetings.cache(owner,[{...meeting,status:'closed',version:2}]);assert.equal((await o.store.capture(capture())).status,'closed');assert.equal(o.sql.prepare('SELECT COUNT(*) AS n FROM local_attendance').get()?.n,0);
  }finally{o.sql.close();}
});
test('cache updates are monotonic, rotate lookup tokens and never expose another account',async()=>{
  const o=await open();try{await ready(o);const rotated='D'.repeat(42)+'A';await o.store.cache(owner,campusId,[{...student,qrToken:rotated,version:2}]);await o.store.cache(owner,campusId,[student]);
    assert.equal((await o.store.capture(capture())).status,'unknown');assert.equal((await o.store.capture(capture({payload:'CL1:'+rotated}))).status,'saved');
    await o.meetings.cache('other',[meeting]);await o.meetings.select('other',{meeting,provisional:false});assert.equal((await o.store.capture(capture({owner:'other',payload:'CL1:'+rotated}))).status,'unknown');
    await assert.rejects(o.store.cache(owner,campusId,[{...student,campusId:otherCampus}]));
  }finally{o.sql.close();}
});
test('offline registration is immediately scannable, preserves dependency and cannot resurrect a replaced canonical token',async()=>{
  const o=await open();try{await o.meetings.cache(owner,[meeting]);await o.meetings.select(owner,{meeting,provisional:false});
    const command:RegistrationCommand={action:'register',campusId,operationId:randomUUID(),originDeviceId:capture().deviceId,observedAt:at,acknowledgeDuplicate:false,qrToken:student.qrToken,
      student:{id:student.id,campusId,fullName:student.fullName,gradeLevel:student.gradeLevel,classification:student.classification,brotherSister:'brother'}};
    await o.registration.save(owner,command);assert.equal((await o.store.capture(capture())).status,'saved');
    const pending=JSON.parse(o.sql.prepare('SELECT payload FROM attendance_outbox').get()?.payload as string);assert.equal(pending.registrationOperationId,command.operationId);assert.equal(pending.studentSnapshot.brotherSister,'brother');
    const next={...meeting,id:randomUUID(),meetingDate:'2026-12-05'};await o.meetings.cache(owner,[next]);await o.meetings.select(owner,{meeting:next,provisional:false});
    await o.store.cache(owner,campusId,[{...student,qrToken:'E'.repeat(42)+'A',version:2}]);assert.equal((await o.store.capture(capture({expectedMeetingId:next.id}))).status,'unknown');
  }finally{o.sql.close();}
});
test('canonical aliases prevent duplicate recapture and preserve original provisional payload',async()=>{
  const o=await open();try{await o.store.cache(owner,campusId,[student]);const command={action:'create' as const,campusId,operationId:randomUUID(),originDeviceId:capture().deviceId,observedAt:at,meeting:{id:randomUUID(),campusId,title:meeting.title,meetingDate:meeting.meetingDate}};
    await o.meetings.saveDraft(owner,command);await o.meetings.select(owner,{meeting:{...meeting,id:command.meeting.id},provisional:true});assert.equal((await o.store.capture(capture({expectedMeetingId:command.meeting.id}))).status,'saved');
    await o.meetings.confirm(owner,command,meeting);assert.equal((await o.store.capture(capture())).status,'duplicate');assert.equal((await o.store.summary(owner,campusId,meeting.id)).totalGathered,1);
    assert.equal(JSON.parse(o.sql.prepare('SELECT payload FROM local_attendance').get()?.payload as string).meetingId,command.meeting.id);
  }finally{o.sql.close();}
});
test('classification follows meeting chronology with incomplete history marked provisional',async()=>{
  const o=await open();try{await ready(o);await o.store.capture(capture());const later={...meeting,id:randomUUID(),meetingDate:'2026-12-05'};
    await o.meetings.cache(owner,[later]);await o.meetings.select(owner,{meeting:later,provisional:false});const returning=await o.store.capture(capture({expectedMeetingId:later.id}));assert.equal(returning.status==='saved'&&returning.classification,'returning');
    const earlier={...meeting,id:randomUUID(),meetingDate:'2026-12-03'};await o.meetings.cache(owner,[earlier]);await o.meetings.select(owner,{meeting:earlier,provisional:false});const first=await o.store.capture(capture({expectedMeetingId:earlier.id}));assert.equal(first.status==='saved'&&first.classification,'first_time');
  }finally{o.sql.close();}
});
test('cancelled canonical meetings are excluded from history even when the original capture used a provisional alias',async()=>{
  const o=await open();try{await o.store.cache(owner,campusId,[student]);const command={action:'create' as const,campusId,operationId:randomUUID(),originDeviceId:capture().deviceId,observedAt:at,meeting:{id:randomUUID(),campusId,title:meeting.title,meetingDate:meeting.meetingDate}};
    await o.meetings.saveDraft(owner,command);await o.meetings.select(owner,{meeting:{...meeting,id:command.meeting.id},provisional:true});await o.store.capture(capture({expectedMeetingId:command.meeting.id}));await o.meetings.confirm(owner,command,meeting);
    await o.meetings.cache(owner,[{...meeting,status:'cancelled',version:2}]);const next={...meeting,id:randomUUID(),meetingDate:'2026-12-05'};await o.meetings.cache(owner,[next]);await o.meetings.select(owner,{meeting:next,provisional:false});
    const result=await o.store.capture(capture({expectedMeetingId:next.id}));assert.equal(result.status==='saved'&&result.classification,'first_time');
  }finally{o.sql.close();}
});
test('independent offline stores both persist their own observation without claiming cross-device uniqueness',async()=>{
  const a=await open(),b=await open();try{await ready(a);await ready(b);assert.equal((await a.store.capture(capture())).status,'saved');
    assert.equal((await b.store.capture(capture({deviceId:'40000000-0000-4000-8000-000000000002'}))).status,'saved');
    for(const o of [a,b])assert.equal(o.sql.prepare('SELECT COUNT(*) AS n FROM attendance_outbox').get()?.n,1);
  }finally{a.sql.close();b.sql.close();}
});
test('unknown future attendance schema preserves pending records and refuses initialization',async()=>{
  const o=await open();try{await ready(o);await o.store.capture(capture());o.sql.exec('INSERT INTO attendance_local_schema VALUES(99)');await assert.rejects(o.store.initialize());
    assert.equal(o.sql.prepare('SELECT COUNT(*) AS n FROM attendance_outbox').get()?.n,1);assert.equal(o.sql.prepare('SELECT version FROM student_schema').get()?.version,2);
  }finally{o.sql.close();}
});
test('local classification never joins a same-ID student from another campus',async()=>{
  const o=await open();try{await ready(o);const otherMeeting={...meeting,id:randomUUID(),campusId:otherCampus,meetingDate:'2026-12-03'};
    const token='F'.repeat(42)+'A';await o.store.cache(owner,otherCampus,[{...student,campusId:otherCampus,qrToken:token}]);await o.meetings.cache(owner,[otherMeeting]);await o.meetings.select(owner,{meeting:otherMeeting,provisional:false});
    assert.equal((await o.store.capture(capture({campusId:otherCampus,expectedMeetingId:otherMeeting.id,payload:'CL1:'+token}))).status,'saved');
    await o.meetings.select(owner,{meeting,provisional:false});const current=await o.store.capture(capture());assert.equal(current.status==='saved'&&current.classification,'first_time');
  }finally{o.sql.close();}
});
