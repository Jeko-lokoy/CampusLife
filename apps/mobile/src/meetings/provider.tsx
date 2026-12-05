'use client';
import { createContext,useContext,useEffect,useState,type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import { type MeetingSelection } from '@campuslife/meeting-client';
import { useAuth } from '../auth/auth-provider';
import { openMeetingStore } from './store';
type Snapshot={scope:string;value:MeetingSelection|null};
const Context=createContext<{selected:MeetingSelection|null;select:(value:MeetingSelection)=>Promise<void>;reload:()=>Promise<void>;clear:()=>Promise<void>}>({selected:null,select:async()=>{},reload:async()=>{},clear:async()=>{}});
export function MeetingProvider({children}:PropsWithChildren){
  const {client,state}=useAuth();const owner=state.grant?.userId;const campus=state.selectedCampusId;const scope=owner&&campus?`${owner}:${campus}`:'';
  const readable=Boolean(campus&&client?.canDisplayMeetingCache(campus));
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  useEffect(()=>{
    if(Platform.OS==='web'||!owner||!campus||!client?.canDisplayMeetingCache(campus))return;
    let mounted=true;void openMeetingStore().then(store=>store.selected(owner,campus)).then(value=>{if(mounted)setSnapshot({scope,value});}).catch(()=>{});
    return()=>{mounted=false;};
  },[owner,campus,scope,client,readable]);
  async function reload(){if(owner&&campus&&Platform.OS!=='web'){const value=await(await openMeetingStore()).selected(owner,campus);setSnapshot({scope,value});}}
  async function select(value:MeetingSelection){
    if(!owner||!campus||value.meeting.campusId!==campus||!client?.canAccess('view_meeting_records',campus)||value.meeting.status!=='open')throw Error('Unauthorized selection.');
    if(Platform.OS!=='web')await(await openMeetingStore()).select(owner,value);setSnapshot({scope,value});
  }
  async function clear(){if(owner&&campus){if(Platform.OS!=='web')await(await openMeetingStore()).clear(owner,campus);setSnapshot({scope,value:null});}}
  const selected=snapshot?.scope===scope&&campus&&client?.canDisplayMeetingCache(campus)?snapshot.value:null;
  return <Context.Provider value={{selected,select,reload,clear}}>{children}</Context.Provider>;
}
export function useMeeting(){return useContext(Context);}
