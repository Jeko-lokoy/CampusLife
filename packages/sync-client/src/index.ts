import { bootstrapPageSchema,meetingResultSchema,observationReceiptSchema,pullPageSchema,studentCommandResultSchema } from '@campuslife/shared';
import { SessionError,type SessionClient } from '@campuslife/auth-client';
import { RegistrationQueue } from '@campuslife/student-client';
import { MeetingStore } from '@campuslife/meeting-client';
import { SyncStore } from './store';
export * from './store';
export const retryDelay=(attempt:number)=>Math.min(60000,2000*2**Math.min(5,Math.max(0,attempt)));
const running=new WeakSet<SessionClient>();
const conflict=(error:unknown)=>error instanceof SessionError&&[400,409,412].includes(error.httpStatus??0);
export async function synchronize(client:SessionClient,store:SyncStore,owner:string,campus:string,force=false,isActive:()=>boolean=()=>true){
  if(running.has(client))return;running.add(client);
  const valid=()=>isActive()&&client.state.grant?.userId===owner&&client.state.selectedCampusId===campus;
  const current=()=>{if(!valid())throw Error('Scope changed');};
  try{if(!valid())return;const savedState=await store.state(owner,campus);if(!force&&Date.now()<savedState.nextAt)return;
    const registrations=new RegistrationQueue(store.db),meetings=new MeetingStore(store.db);
    await store.clearResolved(owner,campus);const issues=new Set((await store.issues(owner,campus)).map(i=>i.operation_id));
    for(const draft of (await registrations.list(owner,campus)).filter(draft=>draft.command.student.brotherSister).slice(0,20)){current();if(draft.status==='duplicate'||issues.has(draft.command.operationId))continue;
      try{const result=studentCommandResultSchema.parse(await client.authorizedCall('studentCommandCall',draft.command));current();if(result.status==='saved')await registrations.complete(owner,draft.command,result.student);else{await registrations.flagDuplicate(owner,draft.command);await store.issue(owner,campus,draft.command.operationId,'registration_duplicate');}}
      catch(error){if(conflict(error)){await store.issue(owner,campus,draft.command.operationId,'registration_conflict');continue;}throw error;}}
    for(const draft of (await meetings.drafts(owner,campus)).slice(0,20)){current();if(issues.has(draft.command.operationId))continue;
      if(!client.canAccess('create_meeting',campus))continue;try{const result=meetingResultSchema.parse(await client.authorizedCall('meetingCommandCall',draft.command));current();
      if(result.status==='conflict')await store.issue(owner,campus,draft.command.operationId,'meeting_conflict');else await meetings.confirm(owner,draft.command,result.meeting);}
      catch(error){if(conflict(error)){await store.issue(owner,campus,draft.command.operationId,'meeting_conflict');continue;}throw error;}}
    const batch=await store.pending(owner,campus);for(const e of batch){current();const canonicalId=await store.dependency(owner,campus,e);if(!canonicalId){await store.issue(owner,campus,e.operationId,'waiting_dependency');continue;}
      try{const receipt=observationReceiptSchema.parse(await client.authorizedCall('uploadObservationCall',{envelope:e,canonicalMeetingId:canonicalId}));current();await store.acknowledge(owner,campus,e,canonicalId,receipt);}
      catch(error){if(conflict(error)){await store.issue(owner,campus,e.operationId,'upload_requires_attention');continue;}throw error;}}
    let moreJobs=false;for(let i=0;i<10;i++){current();const result=await client.authorizedCall('processHistoryJobCall',{campusId:campus}) as {worked:boolean};moreJobs=i===9&&result.worked;if(!result.worked)break;}
    let state=await store.state(owner,campus);let caughtUp=false;const kinds=['students','meetings','canonical_attendance','history_metadata','sync_observations'] as const;
    for(let i=0;i<20;i++){current();if(issues.has('checkpoint'))break;if(state.mode==='bootstrap'){
        const page=bootstrapPageSchema.parse(await client.authorizedCall('bootstrapPageCall',{campusId:campus,kind:kinds[state.kind],...(state.after?{after:state.after}:{}),...(state.base!==null?{base:state.base}:{})}));current();
        state={...state,base:page.base,after:page.next,historyPending:page.historyPending};if(!page.next){if(state.kind===4)state={...state,mode:'delta',checkpoint:page.base,after:null};else state={...state,kind:state.kind+1,after:null};}
        await store.apply(owner,campus,page.items,state);
      }else{let page:ReturnType<typeof pullPageSchema.parse>;try{page=pullPageSchema.parse(await client.authorizedCall('pullChangesCall',{campusId:campus,after:state.checkpoint}));}catch(error){if(conflict(error)){await store.issue(owner,campus,'checkpoint','rebuild_required');break;}throw error;}current();if(page.resetRequired){await store.issue(owner,campus,'checkpoint','rebuild_required');break;}
        state={...state,checkpoint:page.through,historyPending:page.historyPending,attempt:0,nextAt:Date.now()+5000,lastAt:page.hasMore?state.lastAt:new Date().toISOString()};await store.apply(owner,campus,page.items,state);if(!page.hasMore){caughtUp=true;break;}}}
    state=await store.state(owner,campus);await store.setState(owner,campus,{...state,attempt:0,nextAt:Date.now()+(caughtUp&&!moreJobs&&batch.length<20?60000:5000)});
  }catch(error){if(valid()){const currentState=await store.state(owner,campus);await store.setState(owner,campus,{...currentState,attempt:Math.min(10,currentState.attempt+1),nextAt:Date.now()+retryDelay(currentState.attempt)});}throw error;
  }finally{running.delete(client);}
}
