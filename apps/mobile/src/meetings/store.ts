import * as SQLite from 'expo-sqlite';
import { MeetingStore } from '@campuslife/meeting-client';
import { serializedStudentDatabase } from '@campuslife/student-client';
let opening:Promise<MeetingStore>|undefined;
export function openMeetingStore(){
  opening??=(async()=>{
    const db=await SQLite.openDatabaseAsync('campuslife-students-v1.db',{useNewConnection:true});
    await db.execAsync('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    const store=new MeetingStore(serializedStudentDatabase({run:async(sql,...values)=>{await db.runAsync(sql,...values);},all:(sql,...values)=>db.getAllAsync(sql,...values)},sql=>db.execAsync(sql)));
    await store.initialize();return store;
  })().catch(error=>{opening=undefined;throw error;});return opening;
}
