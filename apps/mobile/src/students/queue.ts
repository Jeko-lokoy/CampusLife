import * as SQLite from 'expo-sqlite';
import { RegistrationQueue, serializedStudentDatabase, type SqlExecutor } from '@campuslife/student-client';

let opening: Promise<RegistrationQueue> | undefined;
function adapter(db: SQLite.SQLiteDatabase): SqlExecutor {
  return { run: async (sql, ...params) => { await db.runAsync(sql, ...params); },
    all: (sql, ...params) => db.getAllAsync(sql, ...params) };
}
export function openRegistrationQueue() {
  opening ??= (async () => {
    const db = await SQLite.openDatabaseAsync('campuslife-students-v1.db', { useNewConnection: true });
    await db.execAsync('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    // Expo's exclusive helper creates a new connection; PRAGMA foreign_keys is per connection.
    // Own/serialize this configured connection so FK checks cover every transaction too.
    const database = serializedStudentDatabase(adapter(db), sql => db.execAsync(sql));
    const queue = new RegistrationQueue(database); await queue.initialize(); return queue;
  })().catch(error => { opening = undefined; throw error; });
  return opening;
}
