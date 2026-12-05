import { meetingCommandSchema, meetingSchema, type CreateMeetingCommand, type Meeting } from '@campuslife/shared';
import type { SqlExecutor, StudentDatabase } from '@campuslife/student-client';
export interface MeetingSelection { meeting: Meeting; provisional: boolean; }
export interface MeetingDraft { command: CreateMeetingCommand; }
export class MeetingStore {
  private readonly db: StudentDatabase;
  constructor(db: StudentDatabase) { this.db = db; }
  async initialize() {
    await this.db.transaction(async tx => {
      await tx.run('CREATE TABLE IF NOT EXISTS meeting_schema(version INTEGER PRIMARY KEY)');
      if ((await tx.all<{version:number}>('SELECT version FROM meeting_schema')).some(row=>row.version>1)) throw Error('Unsupported meeting schema.');
      await tx.run(`CREATE TABLE IF NOT EXISTS prepared_meetings(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,meeting_id TEXT NOT NULL,
        meeting_date TEXT NOT NULL,payload TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(owner_uid,campus_id,meeting_id),UNIQUE(owner_uid,campus_id,meeting_date))`);
      await tx.run(`CREATE TABLE IF NOT EXISTS meeting_drafts(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,meeting_id TEXT NOT NULL,
        meeting_date TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner_uid,campus_id,meeting_id),UNIQUE(owner_uid,campus_id,meeting_date))`);
      await tx.run(`CREATE TABLE IF NOT EXISTS meeting_outbox(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,meeting_id TEXT NOT NULL,
        operation_id TEXT NOT NULL UNIQUE,result TEXT,PRIMARY KEY(owner_uid,campus_id,meeting_id),
        FOREIGN KEY(owner_uid,campus_id,meeting_id) REFERENCES meeting_drafts(owner_uid,campus_id,meeting_id))`);
      await tx.run(`CREATE TABLE IF NOT EXISTS meeting_aliases(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,provisional_id TEXT NOT NULL,
        canonical_id TEXT NOT NULL,PRIMARY KEY(owner_uid,campus_id,provisional_id))`);
      await tx.run(`CREATE TABLE IF NOT EXISTS meeting_selection(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,meeting_id TEXT NOT NULL,
        provisional INTEGER NOT NULL CHECK(provisional IN (0,1)),PRIMARY KEY(owner_uid,campus_id))`);
      await tx.run('INSERT OR IGNORE INTO meeting_schema VALUES(1)');
    });
  }
  private async writeCache(tx: SqlExecutor,owner: string,raw: Meeting) {
    const meeting=meetingSchema.parse(raw);
    await tx.run(`INSERT INTO prepared_meetings VALUES(?,?,?,?,?,?) ON CONFLICT(owner_uid,campus_id,meeting_id)
      DO UPDATE SET payload=excluded.payload,version=excluded.version WHERE excluded.version>=prepared_meetings.version`,
      owner,meeting.campusId,meeting.id,meeting.meetingDate,JSON.stringify(meeting),meeting.version);
    const current=(await tx.all<{payload:string}>('SELECT payload FROM prepared_meetings WHERE owner_uid=? AND campus_id=? AND meeting_id=?',owner,meeting.campusId,meeting.id))[0];
    if (meetingSchema.parse(JSON.parse(current.payload)).status!=='open') await tx.run('DELETE FROM meeting_selection WHERE owner_uid=? AND campus_id=? AND meeting_id=?',owner,meeting.campusId,meeting.id);
  }
  async cache(owner: string,meetings: Meeting[]) {
    if(meetings.length>50)throw Error('Cache batch too large.');
    await this.db.transaction(async tx=>{for(const meeting of meetings)await this.writeCache(tx,owner,meeting);});
  }
  async list(owner: string,campusId: string,after?: string):Promise<Meeting[]> {
    return (await this.db.all<{payload:string}>(`SELECT payload FROM prepared_meetings WHERE owner_uid=? AND campus_id=? ${after?'AND meeting_id>?':''} ORDER BY meeting_id LIMIT 100`,owner,campusId,...(after?[after]:[])))
      .map(row=>meetingSchema.parse(JSON.parse(row.payload)));
  }
  async saveDraft(owner: string,raw: CreateMeetingCommand) {
    const command=meetingCommandSchema.parse(raw); if(command.action!=='create')throw Error('Create command required.');
    await this.db.transaction(async tx=>{
      const current=await tx.all<{payload:string}>('SELECT payload FROM meeting_drafts WHERE owner_uid=? AND campus_id=? AND meeting_id=?',owner,command.campusId,command.meeting.id);
      if(current.length){if(current[0].payload===JSON.stringify(command))return;throw Error('Setup identifier already used.');}
      const reserved=await tx.all('SELECT meeting_id FROM prepared_meetings WHERE owner_uid=? AND campus_id=? AND meeting_date=?',owner,command.campusId,command.meeting.meetingDate);
      if(reserved.length)throw Error('Prepare the known canonical meeting instead.');
      await tx.run('INSERT INTO meeting_drafts VALUES(?,?,?,?,?)',owner,command.campusId,command.meeting.id,command.meeting.meetingDate,JSON.stringify(command));
      await tx.run('INSERT INTO meeting_outbox(owner_uid,campus_id,meeting_id,operation_id) VALUES(?,?,?,?)',owner,command.campusId,command.meeting.id,command.operationId);
    });
  }
  async drafts(owner:string,campusId:string):Promise<MeetingDraft[]> {
    const rows=await this.db.all<{payload:string}>(`SELECT d.payload FROM meeting_drafts d JOIN meeting_outbox o USING(owner_uid,campus_id,meeting_id)
      WHERE d.owner_uid=? AND d.campus_id=? AND o.result IS NULL ORDER BY d.meeting_id LIMIT 100`,owner,campusId);
    return rows.map(row=>{const command=meetingCommandSchema.parse(JSON.parse(row.payload));if(command.action!=='create')throw Error('Invalid setup.');return{command};});
  }
  async select(owner:string,selection:MeetingSelection) {
    const meeting=meetingSchema.parse(selection.meeting);if(meeting.status!=='open')throw Error('Meeting is not open.');
    await this.db.transaction(async tx=>{
      const table=selection.provisional?'meeting_drafts':'prepared_meetings';
      const rows=await tx.all<{payload:string}>(`SELECT payload FROM ${table} WHERE owner_uid=? AND campus_id=? AND meeting_id=?`,owner,meeting.campusId,meeting.id);
      if(!rows.length)throw Error('Prepare this meeting first.');
      if(selection.provisional&&!(await tx.all('SELECT meeting_id FROM meeting_outbox WHERE owner_uid=? AND campus_id=? AND meeting_id=? AND result IS NULL',owner,meeting.campusId,meeting.id)).length)throw Error('Setup already resolved.');
      if(!selection.provisional&&meetingSchema.parse(JSON.parse(rows[0].payload)).status!=='open')throw Error('Cached meeting is closed.');
      await tx.run('INSERT INTO meeting_selection VALUES(?,?,?,?) ON CONFLICT(owner_uid,campus_id) DO UPDATE SET meeting_id=excluded.meeting_id,provisional=excluded.provisional',owner,meeting.campusId,meeting.id,selection.provisional?1:0);
    });
  }
  async selected(owner:string,campusId:string):Promise<MeetingSelection|null> {
    const choice=(await this.db.all<{meeting_id:string;provisional:number}>('SELECT meeting_id,provisional FROM meeting_selection WHERE owner_uid=? AND campus_id=?',owner,campusId))[0];
    if(!choice)return null;
    const table=choice.provisional?'meeting_drafts':'prepared_meetings';
    const row=(await this.db.all<{payload:string}>(`SELECT payload FROM ${table} WHERE owner_uid=? AND campus_id=? AND meeting_id=?`,owner,campusId,choice.meeting_id))[0];
    if(!row)return null;
    if(!choice.provisional){const meeting=meetingSchema.parse(JSON.parse(row.payload));return meeting.status==='open'?{meeting,provisional:false}:null;}
    const command=meetingCommandSchema.parse(JSON.parse(row.payload));if(command.action!=='create')throw Error('Invalid setup.');
    return{meeting:meetingSchema.parse({...command.meeting,status:'open',createdBy:owner,version:1,createdAt:command.observedAt,updatedAt:command.observedAt}),provisional:true};
  }
  async clear(owner:string,campusId:string){await this.db.run('DELETE FROM meeting_selection WHERE owner_uid=? AND campus_id=?',owner,campusId);}
  async confirm(owner:string,command:CreateMeetingCommand,raw:Meeting) {
    const meeting=meetingSchema.parse(raw);
    if(meeting.campusId!==command.campusId||meeting.meetingDate!==command.meeting.meetingDate)throw Error('Canonical date/campus mismatch.');
    await this.db.transaction(async tx=>{
      const draft=(await tx.all<{payload:string}>('SELECT payload FROM meeting_drafts WHERE owner_uid=? AND campus_id=? AND meeting_id=?',owner,command.campusId,command.meeting.id))[0];
      if(!draft||draft.payload!==JSON.stringify(meetingCommandSchema.parse(command)))throw Error('Setup changed.');
      await this.writeCache(tx,owner,meeting);
      const alias=(await tx.all<{canonical_id:string}>('SELECT canonical_id FROM meeting_aliases WHERE owner_uid=? AND campus_id=? AND provisional_id=?',owner,command.campusId,command.meeting.id))[0];
      if(alias&&alias.canonical_id!==meeting.id)throw Error('Alias conflict.');
      await tx.run('INSERT OR IGNORE INTO meeting_aliases VALUES(?,?,?,?)',owner,command.campusId,command.meeting.id,meeting.id);
      await tx.run('UPDATE meeting_outbox SET result=? WHERE owner_uid=? AND campus_id=? AND meeting_id=?',JSON.stringify(meeting),owner,command.campusId,command.meeting.id);
      if(meeting.status==='open')await tx.run('UPDATE meeting_selection SET meeting_id=?,provisional=0 WHERE owner_uid=? AND campus_id=? AND meeting_id=?',meeting.id,owner,command.campusId,command.meeting.id);
      else await tx.run('DELETE FROM meeting_selection WHERE owner_uid=? AND campus_id=? AND meeting_id=?',owner,command.campusId,command.meeting.id);
    });
  }
}
