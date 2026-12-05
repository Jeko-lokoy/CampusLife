'use client';
import { useEffect,useRef,useState,type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { synchronize,type SyncStore } from '@campuslife/sync-client';
import { AttendanceStore } from '@campuslife/attendance-client';
import { syncCopy as c } from '@campuslife/shared';
import { useAuth } from '../auth/auth-provider';
import { useMeeting } from '../meetings/provider';
import { openSyncStore } from './store';
import { SyncContext } from './context';
export function SyncProvider({children}:PropsWithChildren){const{client,state}=useAuth();const meeting=useMeeting();const owner=state.grant?.userId,campus=state.selectedCampusId;
  const[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[lastAt,setLastAt]=useState<string|null>(null);
  const[loaded,setLoaded]=useState(false);
  const[counts,setCounts]=useState({review:0,accepted:0,rejected:0,pending:0}),[issues,setIssues]=useState<Array<{operation_id:string;code:string}>>([]);const flight=useRef(false);const scope=useRef('');scope.current=`${owner}:${campus}`;
  async function hydrate(store:SyncStore,activeScope:string){if(!owner||!campus)return;
      const[status,problems,checkpoint]=await Promise.all([store.status(owner,campus),store.issues(owner,campus),store.state(owner,campus)]);if(scope.current!==activeScope)return;
      const readiness=await new AttendanceStore(store.db).readiness(owner,campus);if(scope.current!==activeScope)return;setCounts({...status,pending:readiness.pendingOperations});setIssues(problems);setLastAt(checkpoint.lastAt);setLoaded(true);setMessage(problems.length?c.blocked:c.done);
  }
  async function perform(force=false){if(!client||!owner||!campus||flight.current||AppState.currentState!=='active')return;const activeScope=`${owner}:${campus}`;flight.current=true;setBusy(true);
    try{const store=await openSyncStore();await hydrate(store,activeScope);await synchronize(client,store,owner,campus,force,()=>AppState.currentState==='active');if(scope.current!==activeScope)return;
      await hydrate(store,activeScope);await meeting.reload();
    }catch{if(scope.current===activeScope)setMessage(c.offline);}finally{flight.current=false;setBusy(false);}}
  useEffect(()=>{setLoaded(false);setCounts({review:0,accepted:0,rejected:0,pending:0});setIssues([]);setLastAt(null);setMessage('');if(!owner||!campus||!client)return;
    void perform();const timer=setInterval(()=>{void perform();},10000);const listener=AppState.addEventListener('change',next=>{if(next==='active')void perform();});return()=>{clearInterval(timer);listener.remove();};
  // perform reads current client state; avoid restarting foreground timers during each token refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[owner,campus,client]);
  async function mutate(action:'retry'|'reset'){if(!owner||!campus||flight.current)return;flight.current=true;setBusy(true);
    try{await(await openSyncStore())[action](owner,campus);}catch{setMessage(c.error);}finally{flight.current=false;setBusy(false);}await perform(true);}
  return <SyncContext.Provider value={{loaded,busy,message,lastAt,counts,issues,run:()=>perform(true),retry:()=>mutate('retry'),reset:()=>mutate('reset')}}>{children}</SyncContext.Provider>;
}
