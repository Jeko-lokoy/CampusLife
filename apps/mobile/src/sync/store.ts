import * as SQLite from 'expo-sqlite';
import { RegistrationQueue,serializedStudentDatabase } from '@campuslife/student-client';
import { MeetingStore } from '@campuslife/meeting-client';
import { AttendanceStore } from '@campuslife/attendance-client';
import { SyncStore } from '@campuslife/sync-client';
let opening:Promise<SyncStore>|undefined;
export function openSyncStore(){opening??=(async()=>{const connection=await SQLite.openDatabaseAsync('campuslife-students-v1.db',{useNewConnection:true});await connection.execAsync('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  const db=serializedStudentDatabase({run:async(sql,...p)=>{await connection.runAsync(sql,...p);},all:(sql,...p)=>connection.getAllAsync(sql,...p)},sql=>connection.execAsync(sql));
  await new RegistrationQueue(db).initialize();await new MeetingStore(db).initialize();await new AttendanceStore(db).initialize();return new SyncStore(db);
})().catch(error=>{opening=undefined;throw error;});return opening;}
