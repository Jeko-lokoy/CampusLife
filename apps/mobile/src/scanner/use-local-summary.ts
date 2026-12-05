import { useCallback,useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { type AttendanceSummary } from '@campuslife/shared';
import { useAuth } from '../auth/auth-provider';
import { openAttendanceStore } from './store';
import { useSync } from '../sync/context';
export function useLocalSummary(meetingId?:string){
  const sync=useSync();
  const{client,state}=useAuth();const owner=state.grant?.userId,campus=state.selectedCampusId;
  const scope=owner&&campus&&meetingId?`${owner}:${campus}:${meetingId}`:'';
  const[snapshot,setSnapshot]=useState<{scope:string;summary:AttendanceSummary}|null>(null);
  useFocusEffect(useCallback(()=>{let active=true;
    if(Platform.OS!=='web'&&owner&&campus&&meetingId&&client?.canDisplayStudentCache(campus)){
      void openAttendanceStore().then(store=>store.summary(owner,campus,meetingId)).then(summary=>{if(active)setSnapshot({scope,summary});}).catch(()=>{if(active)setSnapshot(null);});
    }return()=>{active=false;};
  },[owner,campus,meetingId,scope,client,state.status,sync.lastAt]));
  return scope&&snapshot?.scope===scope&&campus&&client?.canDisplayStudentCache(campus)?snapshot.summary:null;
}
export function useLocalReadiness(){
  const sync=useSync();
  const{client,state}=useAuth();const owner=state.grant?.userId,campus=state.selectedCampusId;const scope=owner&&campus?`${owner}:${campus}`:'';
  const[snapshot,setSnapshot]=useState<{scope:string;counts:{cachedStudents:number;pendingOperations:number}}|null>(null);
  useFocusEffect(useCallback(()=>{let active=true;if(Platform.OS!=='web'&&owner&&campus&&client?.canDisplayStudentCache(campus)){
    void openAttendanceStore().then(store=>store.readiness(owner,campus)).then(counts=>{if(active)setSnapshot({scope,counts});}).catch(()=>{if(active)setSnapshot(null);});
  }return()=>{active=false;};},[owner,campus,scope,client,state.status,sync.lastAt]));
  return snapshot?.scope===scope&&campus&&client?.canDisplayStudentCache(campus)?snapshot.counts:null;
}
