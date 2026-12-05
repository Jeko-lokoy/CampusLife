import { brotherSisterSchema, normalizeStudentName, qrPrintRecordSchema, studentCommandSchema, studentViewSchema, type BrotherSister, type QrPrintRecord, type RegistrationCommand, type StudentView } from '@campuslife/shared';

export type SqlValue = string | number | null;
export interface SqlExecutor {
  run(sql: string, ...params: SqlValue[]): Promise<void>;
  all<T>(sql: string, ...params: SqlValue[]): Promise<T[]>;
}
export interface StudentDatabase extends SqlExecutor {
  transaction(task: (tx: SqlExecutor) => Promise<void>): Promise<void>;
}
/** Own one connection: serialize all reads/writes so nothing can enter another call's transaction. */
export function serializedStudentDatabase(connection: SqlExecutor, execute: (sql: string) => Promise<void>): StudentDatabase {
  let tail: Promise<void> = Promise.resolve();
  function schedule<T>(task: () => Promise<T>): Promise<T> {
    const result = tail.then(task); tail = result.then(() => {}, () => {}); return result;
  }
  return {
    run: (sql, ...params) => schedule(() => connection.run(sql, ...params)),
    all: <T>(sql: string, ...params: SqlValue[]) => schedule(() => connection.all<T>(sql, ...params)),
    transaction: task => schedule(async () => {
      await execute('BEGIN IMMEDIATE');
      try { await task(connection); await execute('COMMIT'); }
      catch (error) { await execute('ROLLBACK'); throw error; }
    }),
  };
}
export interface RegistrationDraft { command: RegistrationCommand; status: 'pending' | 'duplicate'; }
const cacheStatement = `INSERT INTO qr_print_cache(owner_uid,campus_id,student_id,payload,version) VALUES(?,?,?,?,?)
  ON CONFLICT(owner_uid,campus_id,student_id) DO UPDATE SET payload=excluded.payload,version=excluded.version
  WHERE excluded.version>=qr_print_cache.version`;

/** Student registration only: no attendance tables, automatic sync, deletion or cross-account reads. */
export class RegistrationQueue {
  private readonly db: StudentDatabase;
  constructor(db: StudentDatabase) { this.db = db; }
  async initialize() {
    await this.db.transaction(async tx => {
      await tx.run('CREATE TABLE IF NOT EXISTS student_schema (version INTEGER PRIMARY KEY)');
      const versions = await tx.all<{ version: number }>('SELECT version FROM student_schema');
      if (versions.some(row => row.version > 2)) throw new Error('Unsupported student schema.');
      await tx.run(`CREATE TABLE IF NOT EXISTS registration_drafts (
        owner_uid TEXT NOT NULL, campus_id TEXT NOT NULL, student_id TEXT NOT NULL, normalized_name TEXT NOT NULL,
        payload TEXT NOT NULL, PRIMARY KEY(owner_uid, campus_id, student_id))`);
      await tx.run(`CREATE TABLE IF NOT EXISTS registration_outbox (
        owner_uid TEXT NOT NULL, campus_id TEXT NOT NULL, student_id TEXT NOT NULL, operation_id TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL CHECK(status IN ('pending','duplicate')), result TEXT,
        PRIMARY KEY(owner_uid, campus_id, student_id),
        FOREIGN KEY(owner_uid, campus_id, student_id) REFERENCES registration_drafts(owner_uid, campus_id, student_id))`);
      await tx.run('CREATE INDEX IF NOT EXISTS registration_names ON registration_drafts(owner_uid, campus_id, normalized_name)');
      await tx.run(`CREATE TABLE IF NOT EXISTS qr_print_cache (
        owner_uid TEXT NOT NULL, campus_id TEXT NOT NULL, student_id TEXT NOT NULL,
        payload TEXT NOT NULL, version INTEGER NOT NULL, PRIMARY KEY(owner_uid,campus_id,student_id))`);
      await tx.run('DELETE FROM student_schema');
      await tx.run('INSERT INTO student_schema(version) VALUES (2)');
    });
  }
  async save(ownerUid: string, raw: RegistrationCommand) {
    const parsed = studentCommandSchema.parse(raw);
    if (parsed.action !== 'register' || !parsed.student.brotherSister) throw new Error('Registration requires Brother or Sister.');
    await this.db.transaction(async tx => {
      const existing = await tx.all<{ payload: string; operation_id: string | null }>(`SELECT d.payload,o.operation_id FROM registration_drafts d
        LEFT JOIN registration_outbox o USING(owner_uid,campus_id,student_id) WHERE d.owner_uid=? AND d.campus_id=? AND d.student_id=?`,
        ownerUid, parsed.campusId, parsed.student.id);
      if (existing.length) {
        if (existing[0].payload === JSON.stringify(parsed) && existing[0].operation_id === parsed.operationId) return;
        throw new Error('Registration identifier is already in use.');
      }
      await tx.run('INSERT INTO registration_drafts(owner_uid,campus_id,student_id,normalized_name,payload) VALUES(?,?,?,?,?)',
        ownerUid, parsed.campusId, parsed.student.id, normalizeStudentName(parsed.student.fullName), JSON.stringify(parsed));
      await tx.run("INSERT INTO registration_outbox(owner_uid,campus_id,student_id,operation_id,status) VALUES(?,?,?,?,'pending')",
        ownerUid, parsed.campusId, parsed.student.id, parsed.operationId);
    });
  }
  async list(ownerUid: string, campusId: string): Promise<RegistrationDraft[]> {
    const rows = await this.db.all<{ payload: string; status: 'pending' | 'duplicate' }>(
      `SELECT d.payload,o.status FROM registration_drafts d JOIN registration_outbox o USING(owner_uid,campus_id,student_id)
       WHERE d.owner_uid=? AND d.campus_id=? AND o.result IS NULL ORDER BY d.student_id LIMIT 100`, ownerUid, campusId);
    return rows.map(row => { const command = studentCommandSchema.parse(JSON.parse(row.payload));
      if (command.action !== 'register') throw new Error('Invalid registration record.');
      return { command, status: row.status }; });
  }
  async duplicateNames(ownerUid: string, campusId: string, name: string) {
    return this.db.all<{ student_id: string }>('SELECT student_id FROM registration_drafts WHERE owner_uid=? AND campus_id=? AND normalized_name=? LIMIT 11',
      ownerUid, campusId, normalizeStudentName(name));
  }
  async flagDuplicate(ownerUid: string, command: RegistrationCommand) {
    await this.db.run("UPDATE registration_outbox SET status='duplicate' WHERE owner_uid=? AND campus_id=? AND student_id=? AND result IS NULL",
      ownerUid, command.campusId, command.student.id);
  }
  async classifyLegacyDraft(ownerUid: string, command: RegistrationCommand, brotherSister: BrotherSister) {
    const current = studentCommandSchema.parse(command);
    const next = studentCommandSchema.parse({ ...command, student: { ...command.student, brotherSister: brotherSisterSchema.parse(brotherSister) } });
    if (current.action !== 'register' || current.student.brotherSister || next.action !== 'register')
      throw new Error('An unclassified registration is required.');
    await this.db.transaction(async tx => {
      const rows = await tx.all<{ payload: string }>(`SELECT d.payload FROM registration_drafts d
        JOIN registration_outbox o USING(owner_uid,campus_id,student_id)
        WHERE d.owner_uid=? AND d.campus_id=? AND d.student_id=? AND o.operation_id=? AND o.result IS NULL`,
        ownerUid, command.campusId, command.student.id, command.operationId);
      if (rows[0]?.payload !== JSON.stringify(current)) throw new Error('Draft requires reloading.');
      await tx.run('UPDATE registration_drafts SET payload=? WHERE owner_uid=? AND campus_id=? AND student_id=?',
        JSON.stringify(next), ownerUid, command.campusId, command.student.id);
    });
    return next;
  }
  async acknowledge(ownerUid: string, command: RegistrationCommand) {
    const canonical = studentCommandSchema.parse(command);
    if (canonical.action !== 'register') throw new Error('Registration required.');
    const next = { ...canonical, acknowledgeDuplicate: true };
    await this.db.transaction(async tx => {
      const rows = await tx.all<{ status: string; payload: string }>(`SELECT o.status,d.payload FROM registration_outbox o
        JOIN registration_drafts d USING(owner_uid,campus_id,student_id) WHERE owner_uid=? AND campus_id=? AND student_id=? AND result IS NULL`,
        ownerUid, command.campusId, command.student.id);
      if (rows[0]?.status !== 'duplicate' || rows[0].payload !== JSON.stringify(canonical)) throw new Error('Draft requires reloading.');
      await tx.run('UPDATE registration_drafts SET payload=? WHERE owner_uid=? AND campus_id=? AND student_id=?',
        JSON.stringify(next), ownerUid, command.campusId, command.student.id);
      await tx.run("UPDATE registration_outbox SET status='pending' WHERE owner_uid=? AND campus_id=? AND student_id=?",
        ownerUid, command.campusId, command.student.id);
    });
    return next;
  }
  async complete(ownerUid: string, command: RegistrationCommand, raw: StudentView) {
    const result = studentViewSchema.parse(raw);
    if (result.id !== command.student.id || result.campusId !== command.campusId) throw new Error('Receipt identity mismatch.');
    await this.db.transaction(async tx => {
      const canonical = studentCommandSchema.parse(command);
      const rows = await tx.all<{ payload: string; operation_id: string }>(`SELECT d.payload,o.operation_id FROM registration_drafts d
        JOIN registration_outbox o USING(owner_uid,campus_id,student_id) WHERE d.owner_uid=? AND d.campus_id=? AND d.student_id=?`,
        ownerUid, command.campusId, command.student.id);
      if (rows[0]?.payload !== JSON.stringify(canonical) || rows[0]?.operation_id !== command.operationId) throw new Error('Registration receipt requires reloading.');
      await tx.run('UPDATE registration_outbox SET result=? WHERE owner_uid=? AND campus_id=? AND student_id=? AND operation_id=?',
        JSON.stringify(result), ownerUid, command.campusId, command.student.id, command.operationId);
      if (command.qrToken) {
        const printRecord = qrPrintRecordSchema.parse({ id: result.id, fullName: result.fullName, qrToken: command.qrToken, version: result.version });
        await tx.run(cacheStatement, ownerUid, command.campusId, result.id, JSON.stringify(printRecord), result.version);
      }
    });
  }
  async cacheQr(ownerUid: string, campusId: string, records: readonly QrPrintRecord[]) {
    const parsed = records.map(record => qrPrintRecordSchema.parse(record));
    if (parsed.length > 100) throw new Error('QR cache batch too large.');
    await this.db.transaction(async tx => {
      for (const record of parsed) await tx.run(cacheStatement, ownerUid, campusId, record.id, JSON.stringify(record), record.version);
    });
  }
  async cachedQr(ownerUid: string, campusId: string, after?: string): Promise<QrPrintRecord[]> {
    const rows = await this.db.all<{ payload: string }>(`SELECT payload FROM qr_print_cache WHERE owner_uid=? AND campus_id=?
      ${after ? 'AND student_id>?' : ''} ORDER BY student_id LIMIT 100`, ownerUid, campusId, ...(after ? [after] : []));
    return rows.map(row => qrPrintRecordSchema.parse(JSON.parse(row.payload)));
  }
  async invalidateQr(ownerUid: string, campusId: string, studentId: string) {
    await this.db.run('DELETE FROM qr_print_cache WHERE owner_uid=? AND campus_id=? AND student_id=?', ownerUid, campusId, studentId);
  }
}
