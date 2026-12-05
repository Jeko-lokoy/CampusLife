import { z } from 'zod';
import { observationEnvelopeSchema,observationReceiptSchema,syncItemSchema,type ObservationEnvelope,type ObservationReceipt,type SyncItem } from '@campuslife/shared';
import type { SqlExecutor,StudentDatabase } from '@campuslife/student-client';
export const stateSchema=z.strictObject({mode:z.enum(['bootstrap','delta']),kind:z.number().int().min(0).max(4),after:z.string().nullable(),base:z.number().int().nonnegative().nullable(),checkpoint:z.number().int().nonnegative(),attempt:z.number().int().nonnegative(),nextAt:z.number().nonnegative(),lastAt:z.string().nullable(),historyPending:z.boolean()});
export type SyncState=z.infer<typeof stateSchema>;
export const initialState:SyncState={mode:'bootstrap',kind:0,after:null,base:null,checkpoint:0,attempt:0,nextAt:0,lastAt:null,historyPending:true};
export class SyncStore {
  constructor(readonly db:StudentDatabase){}
  async state(owner:string,campus:string){const row=(await this.db.all<{payload:string}>('SELECT payload FROM sync_state WHERE owner_uid=? AND campus_id=?',owner,campus))[0];return row?stateSchema.parse(JSON.parse(row.payload)):{...initialState};}
  private async save(tx:SqlExecutor,owner:string,campus:string,state:SyncState){await tx.run('INSERT INTO sync_state VALUES(?,?,?) ON CONFLICT(owner_uid,campus_id) DO UPDATE SET payload=excluded.payload',owner,campus,JSON.stringify(stateSchema.parse(state)));}
  async setState(owner:string,campus:string,state:SyncState){await this.db.transaction(tx=>this.save(tx,owner,campus,state));}
  async apply(owner:string,campus:string,items:SyncItem[],state:SyncState){if(items.length>50)throw Error('Page too large');await this.db.transaction(async tx=>{
    for(const raw of items){const item=syncItemSchema.parse(raw);if(item.kind==='noop')continue;
      if(item.kind==='observation'){await this.delivery(tx,owner,campus,item.value);continue;}
      const d=item.value;if('campusId'in d&&d.campusId!==campus)throw Error('Cross-campus page');
      if(item.kind==='student'){const s=item.value;await tx.run(`INSERT INTO scan_students VALUES(?,?,?,?,?,?) ON CONFLICT(owner_uid,campus_id,student_id) DO UPDATE SET token=excluded.token,payload=excluded.payload,version=excluded.version WHERE excluded.version>=scan_students.version`,owner,campus,s.id,s.qrToken,JSON.stringify(s),s.version);}
      if(item.kind==='meeting'){const m=item.value;await tx.run(`INSERT INTO prepared_meetings VALUES(?,?,?,?,?,?) ON CONFLICT(owner_uid,campus_id,meeting_id) DO UPDATE SET payload=excluded.payload,version=excluded.version WHERE excluded.version>=prepared_meetings.version`,owner,campus,m.id,m.meetingDate,JSON.stringify(m),m.version);
        const current=(await tx.all<{payload:string}>('SELECT payload FROM prepared_meetings WHERE owner_uid=? AND campus_id=? AND meeting_id=?',owner,campus,m.id))[0];if(JSON.parse(current.payload).status!=='open')await tx.run('DELETE FROM meeting_selection WHERE owner_uid=? AND campus_id=? AND meeting_id=?',owner,campus,m.id);}
      if(item.kind==='attendance'){const a=item.value;await tx.run(`INSERT INTO remote_attendance VALUES(?,?,?,?,?,?) ON CONFLICT(owner_uid,campus_id,meeting_id,student_id) DO UPDATE SET payload=excluded.payload,version=excluded.version WHERE excluded.version>=remote_attendance.version`,owner,campus,a.meetingId,a.studentId,JSON.stringify(a),a.version);}
      if(item.kind==='history'){const h=item.value;await tx.run(`INSERT INTO remote_history VALUES(?,?,?,?,?) ON CONFLICT(owner_uid,campus_id,student_id) DO UPDATE SET payload=excluded.payload,version=excluded.version WHERE excluded.version>=remote_history.version`,owner,campus,h.studentId,JSON.stringify(h),h.version);}
    }await this.save(tx,owner,campus,state);
  });}
  private async delivery(tx:SqlExecutor,owner:string,campus:string,raw:ObservationReceipt){const r=observationReceiptSchema.parse(raw);
    const previous=(await tx.all<{record_id:string}>('SELECT record_id FROM attendance_delivery WHERE owner_uid=? AND campus_id=? AND operation_id=?',owner,campus,r.operationId))[0];if(previous&&previous.record_id!==r.recordId)throw Error('Receipt identity mismatch');
    await tx.run(`INSERT INTO attendance_delivery VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner_uid,campus_id,operation_id) DO UPDATE SET status=excluded.status,version=excluded.version,payload=excluded.payload WHERE excluded.version>=attendance_delivery.version`,owner,campus,r.operationId,r.recordId,r.status,r.version,JSON.stringify(r));}
  async acknowledge(owner:string,campus:string,e:ObservationEnvelope,canonicalId:string,raw:ObservationReceipt){const r=observationReceiptSchema.parse(raw);if(r.operationId!==e.operationId||r.recordId!==e.attendance.id||r.canonicalMeetingId!==canonicalId)throw Error('Receipt mismatch');
    await this.db.transaction(async tx=>{const row=(await tx.all<{payload:string}>(`SELECT o.payload FROM attendance_outbox o JOIN local_attendance a ON a.record_id=o.record_id WHERE a.owner_uid=? AND a.campus_id=? AND o.operation_id=?`,owner,campus,e.operationId))[0];
      if(!row||JSON.stringify(observationEnvelopeSchema.parse(JSON.parse(row.payload)))!==JSON.stringify(e))throw Error('Outbox changed');await this.delivery(tx,owner,campus,r);await tx.run('DELETE FROM sync_issues WHERE owner_uid=? AND campus_id=? AND operation_id=?',owner,campus,e.operationId);});}
  async pending(owner:string,campus:string){return(await this.db.all<{payload:string}>(`SELECT o.payload FROM attendance_outbox o JOIN local_attendance a ON a.record_id=o.record_id
    WHERE a.owner_uid=? AND a.campus_id=? AND NOT EXISTS(SELECT 1 FROM attendance_delivery d WHERE d.owner_uid=a.owner_uid AND d.campus_id=a.campus_id AND d.operation_id=o.operation_id)
    AND NOT EXISTS(SELECT 1 FROM sync_issues i WHERE i.owner_uid=a.owner_uid AND i.campus_id=a.campus_id AND i.operation_id=o.operation_id) ORDER BY o.operation_id LIMIT 20`,owner,campus)).map(row=>observationEnvelopeSchema.parse(JSON.parse(row.payload)));}
  async dependency(owner:string,campus:string,e:ObservationEnvelope){
    if(e.registrationOperationId&&!(await this.db.all('SELECT operation_id FROM registration_outbox WHERE owner_uid=? AND campus_id=? AND operation_id=? AND result IS NOT NULL',owner,campus,e.registrationOperationId)).length)return null;
    const alias=(await this.db.all<{canonical_id:string}>('SELECT canonical_id FROM meeting_aliases WHERE owner_uid=? AND campus_id=? AND provisional_id=?',owner,campus,e.attendance.meetingId))[0];if(alias)return alias.canonical_id;
    if(e.provisionalMeeting)return null;
    return(await this.db.all('SELECT meeting_id FROM prepared_meetings WHERE owner_uid=? AND campus_id=? AND meeting_id=?',owner,campus,e.attendance.meetingId)).length?e.attendance.meetingId:null;
  }
  async issue(owner:string,campus:string,id:string,code:string){await this.db.run('INSERT INTO sync_issues VALUES(?,?,?,?) ON CONFLICT(owner_uid,campus_id,operation_id) DO UPDATE SET code=excluded.code',owner,campus,id,code);}
  async issues(owner:string,campus:string){return this.db.all<{operation_id:string;code:string}>('SELECT operation_id,code FROM sync_issues WHERE owner_uid=? AND campus_id=? LIMIT 100',owner,campus);}
  async clearResolved(owner:string,campus:string){await this.db.run(`DELETE FROM sync_issues WHERE owner_uid=? AND campus_id=? AND (
    operation_id IN(SELECT operation_id FROM registration_outbox WHERE owner_uid=? AND campus_id=? AND result IS NOT NULL)
    OR operation_id IN(SELECT operation_id FROM meeting_outbox WHERE owner_uid=? AND campus_id=? AND result IS NOT NULL)
    OR (code='registration_duplicate' AND operation_id IN(SELECT operation_id FROM registration_outbox WHERE owner_uid=? AND campus_id=? AND status='pending')))`,owner,campus,owner,campus,owner,campus,owner,campus);
    const waiting=await this.db.all<{payload:string;operation_id:string}>(`SELECT o.payload,i.operation_id FROM sync_issues i JOIN attendance_outbox o ON o.operation_id=i.operation_id WHERE i.owner_uid=? AND i.campus_id=? AND i.code='waiting_dependency' LIMIT 20`,owner,campus);
    for(const row of waiting)if(await this.dependency(owner,campus,observationEnvelopeSchema.parse(JSON.parse(row.payload))))await this.db.run("DELETE FROM sync_issues WHERE owner_uid=? AND campus_id=? AND operation_id=? AND code='waiting_dependency'",owner,campus,row.operation_id);
  }
  async retry(owner:string,campus:string){await this.db.run('DELETE FROM sync_issues WHERE owner_uid=? AND campus_id=?',owner,campus);const state=await this.state(owner,campus);await this.setState(owner,campus,{...state,nextAt:0,attempt:0});}
  async reset(owner:string,campus:string){await this.db.transaction(async tx=>{for(const table of ['remote_attendance','remote_history','sync_state'])await tx.run(`DELETE FROM ${table} WHERE owner_uid=? AND campus_id=?`,owner,campus);await tx.run("DELETE FROM sync_issues WHERE owner_uid=? AND campus_id=? AND operation_id='checkpoint'",owner,campus);});}
  async status(owner:string,campus:string){const rows=await this.db.all<{status:string;n:number}>('SELECT status,COUNT(*) AS n FROM attendance_delivery WHERE owner_uid=? AND campus_id=? GROUP BY status',owner,campus);return{review:rows.find(r=>r.status==='review')?.n??0,accepted:rows.find(r=>r.status==='accepted')?.n??0,rejected:rows.find(r=>r.status==='rejected')?.n??0};}
}
