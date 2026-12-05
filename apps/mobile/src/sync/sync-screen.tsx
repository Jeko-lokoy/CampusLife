'use client';
import { useState,useEffect } from 'react';
import { Platform,TextInput,View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { reviewObservationSchema,reviewPageSchema,observationReceiptSchema,syncCopy as c,terminology as t,type ObservationReceipt } from '@campuslife/shared';
import { useAuth } from '../auth/auth-provider';
import { useAppTheme } from '../theme/theme-provider';
import { Body,Button,Card } from '../components/ui';
import { ActionFeedback } from '../components/action-feedback';
import { Screen } from '../components/screen';
import { useSync } from './context';
type ReviewRow=ReturnType<typeof reviewPageSchema.parse>['rows'][number];
function Input({label,value,set,disabled}:{label:string;value:string;set:(value:string)=>void;disabled?:boolean}){const{colors}=useAppTheme();return <View style={{gap:6}}><Body>{label}</Body><TextInput accessibilityLabel={label} value={value} onChangeText={set} editable={!disabled} autoCapitalize="none" style={{minHeight:50,padding:12,color:colors.text,borderColor:colors.border,borderWidth:1,borderRadius:10}}/></View>;}
export default function SyncScreen(){const{client,state}=useAuth();const router=useRouter();const campus=state.selectedCampusId;
  return <Screen title={c.title} description={c.intro} back>{campus&&state.grant&&client?.canDisplayStudentCache(campus)?<Workspace key={`${state.grant.userId}:${campus}`} campus={campus}/>:<Button label="Open Serving One Account" onPress={()=>router.push('/account')}/>}</Screen>;
}
function Workspace({campus}:{campus:string}){const{client,state}=useAuth();const sync=useSync();const[rows,setRows]=useState<ReviewRow[]>([]),[after,setAfter]=useState<string|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[chosen,setChosen]=useState<ReviewRow|null>(null);
  const[manualResult,setManualResult]=useState(false);
  async function syncAction(task:()=>Promise<void>){setMessage('');try{await task();setManualResult(true);}catch{setMessage(c.error);}}
  useEffect(()=>{if(manualResult&&!sync.busy){setMessage(sync.message);setManualResult(false);}},[manualResult,sync.busy,sync.message]);
  const reviewer=state.grant!.role==='super_admin';
  async function load(more=false){setBusy(true);try{const page=reviewPageSchema.parse(await client!.authorizedCall('listTimeReviewsCall',{campusId:campus,...(more&&after?{after}:{})}));setRows(page.rows);setAfter(page.next);}catch{setMessage(c.error);}finally{setBusy(false);}}
  return <>
    {Platform.OS==='web'?<Body>{c.native}</Body>:<Card><Body>{sync.busy?c.working:sync.message||c.idle}</Body><Body>{c.last}: {sync.lastAt??'—'}</Body>
      <Body>{c.pending}: {sync.loaded?sync.counts.pending:'—'}</Body><Body>{c.uploaded}: {sync.loaded?sync.counts.review:'—'}</Body><Body>{c.confirmed}: {sync.loaded?sync.counts.accepted:'—'}</Body><Body>{c.rejected}: {sync.loaded?sync.counts.rejected:'—'}</Body>
      <Button label={c.run} busy={sync.busy} disabled={sync.busy} onPress={()=>{void syncAction(sync.run);}}/><Button label={c.retry} secondary disabled={sync.busy} onPress={()=>{void syncAction(sync.retry);}}/>
      <Button label={c.reset} secondary disabled={sync.busy} onPress={()=>{void syncAction(sync.reset);}}/>
      {!!sync.issues.length&&<><Body>{c.issues}</Body>{sync.issues.map(issue=><Body key={issue.operation_id}>{c.issueLabels[issue.code as keyof typeof c.issueLabels]??c.blocked}</Body>)}</>}
    </Card>}
    <ActionFeedback message={message} error={message===c.error} onDismiss={()=>setMessage('')}/>
    {reviewer&&<><Body>{c.policy}</Body><Button label={c.review} busy={busy} disabled={busy} onPress={()=>{void load();}}/>
      {rows.map(row=><Card key={row.id}><Body heading>{row.studentName}</Body><Body>{row.meetingDate}</Body><Body>{row.observedAt}</Body><Body>{row.reason}</Body><Button label={c.choose} disabled={busy} onPress={()=>setChosen(row)}/></Card>)}
      {after&&<Button label={c.more} disabled={busy} onPress={()=>{void load(true);}}/>}
      {chosen&&<ReviewForm key={chosen.id} row={chosen} campus={campus} cancel={()=>setChosen(null)} done={async(_result)=>{setChosen(null);setMessage(c.saved);await load();}}/>}
    </>}
  </>;
}
function ReviewForm({row,campus,cancel,done}:{row:ReviewRow;campus:string;cancel:()=>void;done:(result:ObservationReceipt)=>Promise<void>}){const{client}=useAuth();const[time,setTime]=useState(''),[reason,setReason]=useState(''),[classification,setClassification]=useState(row.classification),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const[pending,setPending]=useState<ReturnType<typeof reviewObservationSchema.parse>|null>(null);const[operationId]=useState(()=>Crypto.randomUUID());
  async function save(decision:'accept'|'reject'){setBusy(true);setMessage('');try{const input=reviewObservationSchema.parse(pending??{decision,operationId,campusId:campus,observationId:row.id,expectedVersion:row.version,reason,...(decision==='accept'?{timeIn:time,classification}:{})});setPending(input);await done(observationReceiptSchema.parse(await client!.authorizedCall('reviewObservationCall',input)));}catch{setMessage(c.error);}finally{setBusy(false);}}
  return <Card><Body heading>{row.studentName}</Body><Input label={c.time} value={time} set={setTime} disabled={busy||!!pending}/><Body>{c.classification}</Body>
    {(['student_saint','gospel_friend']as const).map(value=><Button key={value} label={t[value]} selected={classification===value} secondary disabled={busy||!!pending} onPress={()=>setClassification(value)}/>)}
    <Input label={c.reason} value={reason} set={setReason} disabled={busy||!!pending}/><Body muted>{c.retryNotice}</Body><ActionFeedback message={message} error={message===c.error} onDismiss={()=>setMessage('')}/>
    <Button label={c.approve} disabled={busy||(!!pending&&pending.decision!=='accept')} onPress={()=>{void save('accept');}}/><Button label={c.reject} secondary disabled={busy||(!!pending&&pending.decision!=='reject')} onPress={()=>{void save('reject');}}/>
    <Button label={c.cancel} secondary disabled={busy} onPress={cancel}/></Card>;
}
