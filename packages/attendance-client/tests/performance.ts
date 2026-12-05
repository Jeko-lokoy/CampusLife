import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {RegistrationQueue,serializedStudentDatabase,type SqlExecutor,type SqlValue} from '@campuslife/student-client';
import {MeetingStore} from '@campuslife/meeting-client';
import {AttendanceStore,type CaptureInput} from '../src/index';
import type {ScanStudent,Meeting} from '@campuslife/shared';
const directory=resolve('../../.artifacts/phase14');mkdirSync(directory,{recursive:true});
const filename=join(directory,`performance-${randomUUID()}.db`),owner='synthetic-benchmark',campusId=randomUUID(),at='2026-12-04T04:00:00.000Z',deviceId=randomUUID();
const meeting:Meeting={id:randomUUID(),campusId,title:'Synthetic Performance Meeting',meetingDate:'2026-12-04',status:'open',createdBy:owner,version:1,createdAt:at,updatedAt:at};
async function open(){const sql=new DatabaseSync(filename);sql.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000');const executor:SqlExecutor={run:async(query,...values:SqlValue[])=>{sql.prepare(query).run(...values);},all:async<T>(query:string,...values:SqlValue[])=>sql.prepare(query).all(...values) as T[]};const db=serializedStudentDatabase(executor,async query=>{sql.exec(query);});const registrations=new RegistrationQueue(db);await registrations.initialize();const meetings=new MeetingStore(db);await meetings.initialize();const store=new AttendanceStore(db);await store.initialize();return{sql,store,meetings};}
const students:ScanStudent[]=Array.from({length:10000},(_,i)=>({id:randomUUID(),campusId,fullName:`Synthetic Performance Student ${i}`,gradeLevel:'Grade 12',classification:i%2?'student_saint':'gospel_friend',qrToken:randomBytes(32).toString('base64url'),active:true,version:1,createdAt:at,updatedAt:at}));
const input=(s:ScanStudent):CaptureInput=>({owner,campusId,expectedMeetingId:meeting.id,deviceId,payload:`CL1:${s.qrToken}`,recordId:randomUUID(),operationId:randomUUID(),observedAt:at,authorizationIssuedAt:Date.parse(at),authorized:()=>true});
let connection=await open();try{
  const started=performance.now();for(let i=0;i<students.length;i+=100)await connection.store.cache(owner,campusId,students.slice(i,i+100));const cacheMs=performance.now()-started;
  await connection.meetings.cache(owner,[meeting]);await connection.meetings.select(owner,{meeting,provisional:false});
  const plan=connection.sql.prepare('EXPLAIN QUERY PLAN SELECT payload FROM scan_students WHERE owner_uid=? AND token=?').all(owner,students[0].qrToken);assert.ok(plan.some(row=>String(row.detail).includes('INDEX')));
  const timings:number[]=[];for(const student of students.slice(0,250)){const before=performance.now();assert.equal((await connection.store.capture(input(student))).status,'saved');timings.push(performance.now()-before);}
  const concurrent=await Promise.all(Array.from({length:20},()=>connection.store.capture(input(students[250]))));assert.equal(concurrent.filter(r=>r.status==='saved').length,1);assert.equal(concurrent.filter(r=>r.status==='duplicate').length,19);
  assert.equal(connection.sql.prepare('SELECT COUNT(*) AS n FROM local_attendance').get()!.n,251);assert.equal(connection.sql.prepare('SELECT COUNT(*) AS n FROM attendance_outbox').get()!.n,251);
  const digest=()=>createHash('sha256').update(JSON.stringify(connection.sql.prepare('SELECT operation_id,payload FROM attendance_outbox ORDER BY operation_id').all())).digest('hex');const beforeRestart=digest();
  connection.sql.close();connection=await open();assert.equal(digest(),beforeRestart);assert.equal((await connection.store.capture(input(students[0]))).status,'duplicate');assert.equal((await connection.store.recent(owner,campusId,meeting.id)).length,25);
  const summaryStart=performance.now(),summary=await connection.store.summary(owner,campusId,meeting.id),summaryMs=performance.now()-summaryStart;assert.equal(summary.totalGathered,251);assert.equal(summary.studentSaints+summary.gospelFriends,251);assert.equal((await connection.store.readiness('another-account',campusId)).pendingOperations,0);
  timings.sort((a,b)=>a-b);const result={runtime:process.version,platform:process.platform,sqlite:process.versions.sqlite,cachedStudents:10000,cacheMs,successfulCaptures:251,concurrentCallbacks:20,duplicates:19,captureMs:{p50:timings[Math.floor(timings.length*.5)],p95:timings[Math.floor(timings.length*.95)],max:timings.at(-1)},summaryMs,tokenLookupPlan:plan.map(row=>row.detail),outboxPreservedAfterRestart:true,scope:'Desktop Node SQLite only; not a phone/camera/production SLA'};writeFileSync(join(directory,'sqlite-performance.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
}finally{connection.sql.close();for(const suffix of ['','-wal','-shm']){try{unlinkSync(filename+suffix);}catch{/* SQLite may already remove WAL/SHM when the connection closes. */}}}
