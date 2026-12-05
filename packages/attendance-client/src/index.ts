import { attendanceSchema,historyEntrySchema, classifyAttendance, meetingCommandSchema, meetingSchema, parseQrPayload, scanStudentSchema,
  studentCommandSchema, type ScanStudent, type Meeting, type AttendanceSummary, summarizeAttendance } from '@campuslife/shared';
import type { StudentDatabase } from '@campuslife/student-client';
export type CaptureFailure='invalid'|'unknown'|'wrong_campus'|'inactive'|'closed'|'deniedAccess'|'duplicate';
export type CaptureResult={status:CaptureFailure}|{status:'saved';student:ScanStudent;timeIn:string;classification:'first_time'|'returning';provisional:true};
export interface CaptureInput {owner:string;campusId:string;expectedMeetingId:string;deviceId:string;payload:string;recordId:string;operationId:string;observedAt:string;authorizationIssuedAt:number;authorized:()=>boolean;}
/** Offline-only persistence. No transport and no success before the transaction resolves. */
export class AttendanceStore {
  constructor(private readonly db:StudentDatabase){}
  async initialize(){await this.db.transaction(async tx=>{
    await tx.run('CREATE TABLE IF NOT EXISTS attendance_local_schema(version INTEGER PRIMARY KEY)');
    if((await tx.all<{version:number}>('SELECT version FROM attendance_local_schema')).some(r=>r.version>2))throw Error('Unsupported attendance schema');
    await tx.run(`CREATE TABLE IF NOT EXISTS scan_students(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,student_id TEXT NOT NULL,token TEXT NOT NULL,payload TEXT NOT NULL,version INTEGER NOT NULL,
      PRIMARY KEY(owner_uid,campus_id,student_id),UNIQUE(owner_uid,token))`);
    await tx.run(`CREATE TABLE IF NOT EXISTS local_attendance(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,meeting_id TEXT NOT NULL,student_id TEXT NOT NULL,
      record_id TEXT NOT NULL UNIQUE,payload TEXT NOT NULL,classification TEXT NOT NULL,student_snapshot TEXT NOT NULL,
      PRIMARY KEY(owner_uid,campus_id,meeting_id,student_id))`);
    await tx.run(`CREATE TABLE IF NOT EXISTS attendance_outbox(operation_id TEXT PRIMARY KEY,record_id TEXT NOT NULL UNIQUE,payload TEXT NOT NULL,
      FOREIGN KEY(record_id) REFERENCES local_attendance(record_id))`);
    await tx.run(`CREATE TABLE IF NOT EXISTS attendance_delivery(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,operation_id TEXT NOT NULL,record_id TEXT NOT NULL,status TEXT NOT NULL,version INTEGER NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner_uid,campus_id,operation_id))`);
    await tx.run(`CREATE TABLE IF NOT EXISTS remote_attendance(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,meeting_id TEXT NOT NULL,student_id TEXT NOT NULL,payload TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(owner_uid,campus_id,meeting_id,student_id))`);
    await tx.run(`CREATE TABLE IF NOT EXISTS remote_history(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,student_id TEXT NOT NULL,payload TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(owner_uid,campus_id,student_id))`);
    await tx.run('CREATE TABLE IF NOT EXISTS sync_state(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner_uid,campus_id))');
    await tx.run('CREATE TABLE IF NOT EXISTS sync_issues(owner_uid TEXT NOT NULL,campus_id TEXT NOT NULL,operation_id TEXT NOT NULL,code TEXT NOT NULL,PRIMARY KEY(owner_uid,campus_id,operation_id))');
    await tx.run('DELETE FROM attendance_local_schema WHERE version<2');await tx.run('INSERT OR IGNORE INTO attendance_local_schema VALUES(2)');
    await tx.run("CREATE INDEX IF NOT EXISTS registration_draft_qr ON registration_drafts(owner_uid,campus_id,json_extract(payload,'$.qrToken'))");
    await tx.run('CREATE INDEX IF NOT EXISTS attendance_student_history ON local_attendance(owner_uid,student_id)');
    await tx.run('CREATE INDEX IF NOT EXISTS meeting_alias_target ON meeting_aliases(owner_uid,campus_id,canonical_id)');
  });}
  async cache(owner:string,campusId:string,students:ScanStudent[]){if(students.length>100)throw Error('Page too large');await this.db.transaction(async tx=>{
    for(const raw of students){const student=scanStudentSchema.parse(raw);if(student.campusId!==campusId)throw Error('Wrong campus page');
      await tx.run(`INSERT INTO scan_students VALUES(?,?,?,?,?,?) ON CONFLICT(owner_uid,campus_id,student_id) DO UPDATE SET
        token=excluded.token,payload=excluded.payload,version=excluded.version WHERE excluded.version>=scan_students.version`,owner,campusId,student.id,student.qrToken,JSON.stringify(student),student.version);}
  });}
  async capture(input:CaptureInput):Promise<CaptureResult>{
    const parsed=parseQrPayload(input.payload);if(!parsed)return{status:'invalid'};
    let result:CaptureResult={status:'deniedAccess'};
    await this.db.transaction(async tx=>{
      if(!input.authorized())return;
      const choice=(await tx.all<{meeting_id:string;provisional:number}>('SELECT meeting_id,provisional FROM meeting_selection WHERE owner_uid=? AND campus_id=?',input.owner,input.campusId))[0];
      if(!choice||choice.meeting_id!==input.expectedMeetingId){result={status:'closed'};return;}
      const table=choice.provisional?'meeting_drafts':'prepared_meetings';
      const raw=(await tx.all<{payload:string}>(`SELECT payload FROM ${table} WHERE owner_uid=? AND campus_id=? AND meeting_id=?`,input.owner,input.campusId,choice.meeting_id))[0];
      if(!raw){result={status:'closed'};return;}
      let meeting:Meeting;
      if(choice.provisional){const command=meetingCommandSchema.parse(JSON.parse(raw.payload));if(command.action!=='create')throw Error('Invalid setup');meeting=meetingSchema.parse({...command.meeting,status:'open',version:1,createdBy:input.owner,createdAt:command.observedAt,updatedAt:command.observedAt});}
      else meeting=meetingSchema.parse(JSON.parse(raw.payload));
      if(meeting.status!=='open'||meeting.campusId!==input.campusId){result={status:'closed'};return;}
      const cached=(await tx.all<{payload:string}>('SELECT payload FROM scan_students WHERE owner_uid=? AND token=?',input.owner,parsed.token))[0];
      let student=cached?scanStudentSchema.parse(JSON.parse(cached.payload)):null;
      let registrationOperationId:string|null=null;
      if(!student){
        const drafts=await tx.all<{payload:string}>(`SELECT d.payload FROM registration_drafts d JOIN registration_outbox o USING(owner_uid,campus_id,student_id)
          WHERE d.owner_uid=? AND d.campus_id=? AND json_extract(d.payload,'$.qrToken')=? AND o.result IS NULL
          AND NOT EXISTS(SELECT 1 FROM scan_students s WHERE s.owner_uid=d.owner_uid AND s.campus_id=d.campus_id AND s.student_id=d.student_id)`,input.owner,input.campusId,parsed.token);
        for(const row of drafts){const command=studentCommandSchema.parse(JSON.parse(row.payload));if(command.action==='register'&&command.qrToken===parsed.token){
          const{contactNumber:ignored,...minimal}=command.student;void ignored;
          student=scanStudentSchema.parse({...minimal,qrToken:command.qrToken,active:true,version:1,createdAt:command.observedAt,updatedAt:command.observedAt});registrationOperationId=command.operationId;break;}}
      }
      if(!student){result={status:'unknown'};return;}
      if(student.campusId!==input.campusId){result={status:'wrong_campus'};return;}
      if(!student.active){result={status:'inactive'};return;}
      const duplicate=await tx.all(`SELECT record_id FROM local_attendance WHERE owner_uid=? AND campus_id=? AND student_id=? AND
        (meeting_id=? OR meeting_id IN(SELECT provisional_id FROM meeting_aliases WHERE owner_uid=? AND campus_id=? AND canonical_id=?))`,input.owner,input.campusId,student.id,meeting.id,input.owner,input.campusId,meeting.id);
      if(duplicate.length){result={status:'duplicate'};return;}
      if((await tx.all('SELECT student_id FROM remote_attendance WHERE owner_uid=? AND campus_id=? AND meeting_id=? AND student_id=?',input.owner,input.campusId,meeting.id,student.id)).length){result={status:'duplicate'};return;}
      const previous=await tx.all<{payload:string}>(`SELECT a.payload FROM
        (SELECT owner_uid,campus_id,student_id,meeting_id,payload FROM local_attendance UNION ALL SELECT owner_uid,campus_id,student_id,meeting_id,payload FROM remote_attendance) a
        LEFT JOIN meeting_aliases alias ON alias.owner_uid=a.owner_uid AND alias.campus_id=a.campus_id AND alias.provisional_id=a.meeting_id
        LEFT JOIN prepared_meetings m ON m.owner_uid=a.owner_uid AND m.campus_id=a.campus_id AND m.meeting_id=COALESCE(alias.canonical_id,a.meeting_id)
        WHERE a.owner_uid=? AND a.campus_id=? AND a.student_id=? AND (m.payload IS NULL OR json_extract(m.payload,'$.status')!='cancelled')`,input.owner,input.campusId,student.id);
      const classification=classifyAttendance({studentId:student.id,meetingId:meeting.id,meetingDate:meeting.meetingDate,history:previous.map(row=>{
        const a=JSON.parse(row.payload);return historyEntrySchema.parse({meetingId:a.meetingId,studentId:a.studentId,meetingDate:a.meetingDate,meetingStatus:a.meetingStatus,voidedAt:a.voidedAt});}),historyComplete:false});
      const attendance=attendanceSchema.parse({id:input.recordId,campusId:input.campusId,meetingId:meeting.id,studentId:student.id,meetingDate:meeting.meetingDate,meetingStatus:meeting.status,
        status:'present',studentClassificationSnapshot:student.classification,timeIn:input.observedAt,observedDeviceTime:input.observedAt,receivedAt:null,deviceId:input.deviceId,voidedAt:null});
      if(!input.authorized()){result={status:'deniedAccess'};return;}
      await tx.run('INSERT INTO local_attendance VALUES(?,?,?,?,?,?,?,?)',input.owner,input.campusId,meeting.id,student.id,attendance.id,JSON.stringify(attendance),classification.classification,JSON.stringify(student));
      await tx.run('INSERT INTO attendance_outbox VALUES(?,?,?)',input.operationId,attendance.id,JSON.stringify({schemaVersion:1,operationId:input.operationId,actorUid:input.owner,attendance,meetingSnapshot:meeting,
        provisionalMeeting:Boolean(choice.provisional),studentSnapshot:student,registrationOperationId,authorizationIssuedAt:input.authorizationIssuedAt,clockTrusted:false,classificationProvisional:true}));
      result={status:'saved',student,timeIn:attendance.timeIn,classification:classification.classification,provisional:true};
    });return result;
  }
  async summary(owner:string,campusId:string,meetingId:string):Promise<AttendanceSummary>{
    const rows=await this.db.all<{payload:string;classification:'first_time'|'returning'}>(`SELECT a.payload,a.classification FROM local_attendance a
      LEFT JOIN attendance_delivery d ON d.owner_uid=a.owner_uid AND d.campus_id=a.campus_id AND d.record_id=a.record_id
      WHERE a.owner_uid=? AND a.campus_id=? AND (d.status IS NULL OR d.status IN('review','accepted')) AND
      (meeting_id=? OR meeting_id IN(SELECT provisional_id FROM meeting_aliases WHERE owner_uid=? AND campus_id=? AND canonical_id=?))
      ORDER BY json_extract(a.payload,'$.timeIn'),a.record_id`,owner,campusId,meetingId,owner,campusId,meetingId);
    const unique=new Map<string,ReturnType<typeof attendanceSchema.parse>&{attendanceClassification:'first_time'|'returning'}>();
    const remote=await this.db.all<{payload:string;history:string|null}>(`SELECT a.payload,h.payload AS history FROM remote_attendance a LEFT JOIN remote_history h ON h.owner_uid=a.owner_uid AND h.campus_id=a.campus_id AND h.student_id=a.student_id WHERE a.owner_uid=? AND a.campus_id=? AND a.meeting_id=?`,owner,campusId,meetingId);
    for(const row of remote){const data=JSON.parse(row.payload),{version:ignoredVersion,winningObservationId:ignoredWinner,...raw}=data;void ignoredVersion;void ignoredWinner;const a=attendanceSchema.parse(raw);
      const history=row.history?JSON.parse(row.history):null;unique.set(a.studentId,{...a,attendanceClassification:!history||history.pending||!history.firstMeetingId||history.firstMeetingId===meetingId?'first_time':'returning'});}
    for(const row of rows){const attendance=attendanceSchema.parse(JSON.parse(row.payload));if(!unique.has(attendance.studentId))unique.set(attendance.studentId,{...attendance,meetingId,attendanceClassification:row.classification});}
    return summarizeAttendance([...unique.values()].map(a=>({meetingId:a.meetingId,studentId:a.studentId,meetingStatus:a.meetingStatus,voidedAt:a.voidedAt,studentClassificationSnapshot:a.studentClassificationSnapshot,attendanceClassification:a.attendanceClassification})));
  }
  async recent(owner:string,campusId:string,meetingId:string){
    const rows=await this.db.all<{payload:string;student_snapshot:string;classification:'first_time'|'returning';delivery:string|null}>(`SELECT a.payload,a.student_snapshot,a.classification,d.status AS delivery FROM local_attendance a LEFT JOIN attendance_delivery d ON d.owner_uid=a.owner_uid AND d.campus_id=a.campus_id AND d.record_id=a.record_id
      WHERE a.owner_uid=? AND a.campus_id=? AND (a.meeting_id=? OR a.meeting_id IN(SELECT provisional_id FROM meeting_aliases WHERE owner_uid=? AND campus_id=? AND canonical_id=?))
      ORDER BY json_extract(a.payload,'$.timeIn') DESC,a.record_id DESC LIMIT 25`,owner,campusId,meetingId,owner,campusId,meetingId);
    return rows.map(row=>{const attendance=attendanceSchema.parse(JSON.parse(row.payload));const student=scanStudentSchema.parse(JSON.parse(row.student_snapshot));
      return{id:attendance.id,name:student.fullName,classification:attendance.studentClassificationSnapshot,attendanceClassification:row.classification,timeIn:attendance.timeIn,delivery:row.delivery??'pending'};});
  }
  async readiness(owner:string,campusId:string){
    let result={cachedStudents:0,pendingOperations:0};
    await this.db.transaction(async tx=>{const count=(await tx.all<{n:number}>('SELECT COUNT(*) AS n FROM scan_students WHERE owner_uid=? AND campus_id=?',owner,campusId))[0].n;
      const pending=(await tx.all<{n:number}>(`SELECT (SELECT COUNT(*) FROM attendance_outbox o JOIN local_attendance a ON a.record_id=o.record_id WHERE a.owner_uid=? AND a.campus_id=? AND NOT EXISTS(SELECT 1 FROM attendance_delivery d WHERE d.owner_uid=a.owner_uid AND d.campus_id=a.campus_id AND d.operation_id=o.operation_id))+
        (SELECT COUNT(*) FROM registration_outbox WHERE owner_uid=? AND campus_id=? AND result IS NULL)+
        (SELECT COUNT(*) FROM meeting_outbox WHERE owner_uid=? AND campus_id=? AND result IS NULL) AS n`,owner,campusId,owner,campusId,owner,campusId))[0].n;
      result={cachedStudents:count,pendingOperations:pending};});return result;
  }
}
