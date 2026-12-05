import * as SQLite from 'expo-sqlite';
import { RegistrationQueue,serializedStudentDatabase } from '@campuslife/student-client';
import { MeetingStore } from '@campuslife/meeting-client';
import { AttendanceStore } from '@campuslife/attendance-client';
let opening:Promise<AttendanceStore>|undefined;
export function openAttendanceStore(){
  opening??=(async()=>{const connection=await SQLite.openDatabaseAsync('campuslife-students-v1.db',{useNewConnection:true});
    await connection.execAsync('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    const db=serializedStudentDatabase({run:async(sql,...params)=>{await connection.runAsync(sql,...params);},all:(sql,...params)=>connection.getAllAsync(sql,...params)},sql=>connection.execAsync(sql));
    await new RegistrationQueue(db).initialize();await new MeetingStore(db).initialize();const store=new AttendanceStore(db);await store.initialize();return store;
  })().catch(error=>{opening=undefined;throw error;});return opening;
}
