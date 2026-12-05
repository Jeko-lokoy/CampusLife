import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { serializedStudentDatabase, type SqlExecutor, type SqlValue } from '@campuslife/student-client';
import { meetingCommandSchema, formatMeetingSetup, parseMeetingSetup, canTransitionMeeting, type CreateMeetingCommand, type Meeting } from '@campuslife/shared';
import { MeetingStore, meetingSetupMatrix } from '../src/index';
const campusId='10000000-0000-4000-8000-000000000001';
const command:CreateMeetingCommand={action:'create',operationId:'50000000-0000-4000-8000-000000000091',campusId,
  originDeviceId:'40000000-0000-4000-8000-000000000001',observedAt:'2026-12-03T00:00:00.000Z',
  meeting:{id:'30000000-0000-4000-8000-000000000091',campusId,title:'Weekly Campus Meeting',meetingDate:'2027-01-01'}};
const canonical:Meeting={...command.meeting,id:'30000000-0000-4000-8000-000000000092',status:'open',version:1,createdBy:'synthetic-owner',createdAt:command.observedAt,updatedAt:command.observedAt};
function open(fail=false,filename=':memory:'){const sql=new DatabaseSync(filename);sql.exec('PRAGMA foreign_keys=ON');const executor:SqlExecutor={
  run:async(query,...values:SqlValue[])=>{if(fail&&query.startsWith('INSERT INTO meeting_outbox'))throw Error('Interrupted');sql.prepare(query).run(...values);},
  all:async<T>(query:string,...values:SqlValue[])=>sql.prepare(query).all(...values) as T[]};
  return{sql,store:new MeetingStore(serializedStudentDatabase(executor,async query=>{sql.exec(query);}))};}
test('setup codes round-trip Unicode and reject student payloads, invalid dates and noncanonical encoding',()=>{
  const value={...command.meeting,title:'Weekly: \u805a\u4f1a & fellowship'};const code=formatMeetingSetup(value);
  assert.deepEqual(parseMeetingSetup(code),value);for(const bad of ['CL1:abc',code+' ',code.replace('2027-01-01','2027-02-30'),code.replace('%3A','%3a')])assert.equal(parseMeetingSetup(bad),null);
  const matrix=meetingSetupMatrix(code);assert.equal(matrix.length,matrix[0].length);assert.ok(matrix.length>=21);
  assert.ok(meetingSetupMatrix(formatMeetingSetup({...value,title:'\u805a'.repeat(200)})).length>21);
});
test('commands enforce campus consistency and terminal cancellation',()=>{
  assert.equal(meetingCommandSchema.safeParse({...command,campusId:canonical.id}).success,false);
  assert.equal(meetingCommandSchema.safeParse({...command,unexpected:true}).success,false);
  assert.equal(canTransitionMeeting('cancelled','reopen'),false);assert.equal(canTransitionMeeting('open','reopen'),false);assert.equal(canTransitionMeeting('closed','reopen'),true);
});
test('SQLite draft and outbox are atomic, retry-safe, account-scoped and date-unique',async()=>{
  const{sql,store}=open();try{await store.initialize();await store.saveDraft('owner',command);await store.saveDraft('owner',command);
    assert.equal((await store.drafts('owner',campusId)).length,1);assert.equal((await store.drafts('other',campusId)).length,0);
    await assert.rejects(store.saveDraft('owner',{...command,operationId:canonical.id,meeting:{...command.meeting,id:canonical.id}}));
    assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM meeting_outbox').get()?.n,1);
  }finally{sql.close();}
  const broken=open(true);try{await broken.store.initialize();await assert.rejects(broken.store.saveDraft('owner',command));assert.equal(broken.sql.prepare('SELECT COUNT(*) AS n FROM meeting_drafts').get()?.n,0);}finally{broken.sql.close();}
});
test('explicit canonical resolution retains original payload, links selection and closes stale caches monotonically',async()=>{
  const{sql,store}=open();try{await store.initialize();await store.saveDraft('owner',command);
    await store.select('owner',{meeting:{...canonical,...command.meeting},provisional:true});
    await assert.rejects(store.confirm('owner',command,{...canonical,meetingDate:'2027-01-02'}));
    await store.confirm('owner',command,canonical);assert.equal((await store.selected('owner',campusId))?.meeting.id,canonical.id);
    assert.equal((await store.drafts('owner',campusId)).length,0);assert.equal(sql.prepare('SELECT canonical_id FROM meeting_aliases').get()?.canonical_id,canonical.id);
    assert.equal(JSON.parse(sql.prepare('SELECT payload FROM meeting_drafts').get()?.payload as string).meeting.id,command.meeting.id);
    await store.cache('owner',[{...canonical,status:'closed',version:2}]);await store.cache('owner',[canonical]);
    assert.equal(await store.selected('owner',campusId),null);assert.equal((await store.list('owner',campusId))[0].status,'closed');
    await assert.rejects(store.select('owner',{meeting:canonical,provisional:false}));
  }finally{sql.close();}
});
test('meeting initialization preserves existing student tables and fails closed on future schema',async()=>{
  const{sql,store}=open();try{sql.exec('CREATE TABLE student_schema(version INTEGER);INSERT INTO student_schema VALUES(2)');await store.initialize();
    assert.equal(sql.prepare('SELECT version FROM student_schema').get()?.version,2);sql.exec('INSERT INTO meeting_schema VALUES(99)');await assert.rejects(store.initialize());
  }finally{sql.close();}
});
test('draft, operation identity and provisional selection survive database close and reopen',async()=>{
  const filename=join(tmpdir(),'campuslife-meeting-'+randomUUID()+'.db');let opened=open(false,filename);
  try{await opened.store.initialize();await opened.store.saveDraft('owner',command);await opened.store.select('owner',{meeting:{...canonical,...command.meeting},provisional:true});
    opened.sql.close();opened=open(false,filename);await opened.store.initialize();assert.deepEqual((await opened.store.drafts('owner',campusId))[0].command,command);
    assert.equal((await opened.store.selected('owner',campusId))?.provisional,true);
  }finally{opened.sql.close();unlinkSync(filename);}
});
