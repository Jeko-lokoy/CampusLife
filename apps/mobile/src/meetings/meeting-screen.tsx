'use client';
import { useEffect,useMemo,useState,useRef } from 'react';
import { Platform,Share,TextInput,View,Pressable } from 'react-native';
import { useRouter,useLocalSearchParams } from 'expo-router';
import * as Crypto from 'expo-crypto';
import Svg,{Rect,Path} from 'react-native-svg';
import { mobileDesignCopy as design,meetingCopy as c,mobileWorkflowCopy as ux,meetingCommandSchema,meetingSchema,formatMeetingSetup,parseMeetingSetup,toManilaMeetingDate,
  type Meeting,type MeetingCommand,type CreateMeetingCommand,type MeetingQuery } from '@campuslife/shared';
import { MeetingApi,meetingSetupMatrix,type MeetingDraft,type MeetingStore } from '@campuslife/meeting-client';
import { Icon } from '../components/icon';
import { ActionFeedback } from '../components/action-feedback';
import { Screen } from '../components/screen';
import { Body,Button,Card,Badge } from '../components/ui';
import { CampusSelector } from '../components/design';
import { useAuth } from '../auth/auth-provider';
import { fontFamily } from '../theme/fonts';
import { useAppTheme } from '../theme/theme-provider';
import { openMeetingStore } from './store';
import { meetingView,meetingDay } from './presentation';
import { useLocalSummary } from '../scanner/use-local-summary';
import { useMeeting } from './provider';

function Input({label,value,onChange,disabled=false}:{label:string;value:string;onChange:(value:string)=>void;disabled?:boolean}){
  const{colors}=useAppTheme();return <View style={{gap:6}}><Body>{label}</Body><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} editable={!disabled}
    autoCapitalize="none" style={{fontFamily,backgroundColor:colors.surface,minHeight:52,padding:12,borderWidth:1,borderColor:colors.border,color:colors.text,borderRadius:14}}/></View>;
}
function provisional(owner:string,command:CreateMeetingCommand):Meeting{return meetingSchema.parse({...command.meeting,status:'open',version:1,createdBy:owner,createdAt:command.observedAt,updatedAt:command.observedAt});}
export function MeetingScreen(){
  const{client,state}=useAuth();const router=useRouter();const campus=state.selectedCampusId;
  return <Screen icon="meetings" title={design.meetingsTitle} description={design.meetingsIntro}>{campus&&state.grant&&client?.canDisplayMeetingCache(campus)
    ?<Workspace key={`${state.grant.userId}:${campus}`} owner={state.grant.userId} campus={campus}/>
    :<Card><Body>{c.signin}</Body><Button label={c.account} onPress={()=>router.push('/account')}/><Button label={design.createMeeting} disabled/></Card>}</Screen>;
}
function Workspace({owner,campus}:{owner:string;campus:string}){
  const{client,state}=useAuth();const router=useRouter();const params=useLocalSearchParams<{create?:string;pick?:string}>();const{colors}=useAppTheme();const[segment,setSegment]=useState('upcoming');const[toolsOpen,setToolsOpen]=useState(false);const[focusedView,setFocusedView]=useState<string|null>(null);const selection=useMeeting();const api=useMemo(()=>new MeetingApi(client!),[client]);
  const[store,setStore]=useState<MeetingStore|null>(null);const[rows,setRows]=useState<Meeting[]>([]);const[drafts,setDrafts]=useState<MeetingDraft[]>([]);
  const[filtersOpen,setFiltersOpen]=useState(false),[expandedMeeting,setExpandedMeeting]=useState<string|null>(null);
  const actionRunning=useRef(false),initialRequested=useRef(false),selectionRunning=useRef(false);
  const[selecting,setSelecting]=useState<string|null>(null);
  const[busy,setBusy]=useState(false);const[message,setMessage]=useState('');const[form,setForm]=useState<'new'|{meeting:Meeting;action:'edit'|'close'|'cancel'|'reopen'}|null>(null);
  const[from,setFrom]=useState('');const[to,setTo]=useState('');const[status,setStatus]=useState<''|'open'|'closed'|'cancelled'>('');
  const[query,setQuery]=useState<MeetingQuery|null>(null);const[next,setNext]=useState<{date:string;id:string}|null>(null);const[localNext,setLocalNext]=useState<string|undefined>();
  const[setup,setSetup]=useState('');const[shown,setShown]=useState<Meeting|null>(null);const[conflict,setConflict]=useState<{command:CreateMeetingCommand;meeting:Meeting}|null>(null);
  const summary=useLocalSummary(selection.selected?.meeting.id);
  const allowed=(permission:'create_meeting'|'start_meeting'|'close_meeting'|'view_meeting_records')=>client!.canAccess(permission,campus);
  useEffect(()=>{if(Platform.OS==='web')return;let mounted=true;void openMeetingStore().then(async value=>{const pending=await value.drafts(owner,campus),cached=await value.list(owner,campus);if(mounted){setStore(value);setDrafts(pending);setRows(cached);}}).catch(()=>{if(mounted)setMessage(c.error);});return()=>{mounted=false;};},[owner,campus]);
  async function act(task:()=>Promise<void>){if(actionRunning.current)return;actionRunning.current=true;setBusy(true);setMessage('');try{await task();}catch{setMessage(c.error);}finally{actionRunning.current=false;setBusy(false);}}
  async function chooseMeeting(meeting:Meeting,openScanner=false){if(selectionRunning.current)return;selectionRunning.current=true;setSelecting(meeting.id);try{await selection.select({meeting,provisional:false});if(openScanner){router.setParams({pick:undefined});router.push('/scan');}else setMessage(ux.meetingReady);}catch{setMessage(c.error);}finally{selectionRunning.current=false;setSelecting(null);}}
  async function updateCache(meetings:Meeting[]){if(store){await store.cache(owner,meetings);await selection.reload();}else if(selection.selected&&meetings.some(m=>m.id===selection.selected!.meeting.id&&m.status!=='open'))await selection.clear();}
  async function load(more=false){const parameters:MeetingQuery=more&&query?{...query,before:next??undefined}:{campusId:campus,status:status||undefined,from:from||undefined,to:to||undefined};
    const page=await api.list(parameters);await updateCache(page.meetings);setRows(current=>more?[...current,...page.meetings.filter(m=>!current.some(old=>old.id===m.id))]:page.meetings);setNext(page.next);setQuery(parameters);setLocalNext(undefined);if(!page.meetings.length&&!more)setMessage(c.empty);}
  async function local(after?:string){if(!store||!allowed('view_meeting_records'))throw Error('Unavailable');const page=await store.list(owner,campus,after);setRows(page);setNext(null);setLocalNext(page.length===100?page.at(-1)?.id:undefined);if(!page.length)setMessage(c.empty);}
  async function refreshDrafts(){if(store)setDrafts(await store.drafts(owner,campus));}
  async function submit(command:CreateMeetingCommand){const result=await api.command(command);if(result.status==='conflict'){setConflict({command,meeting:result.meeting});setMessage(c.conflict);return;}
    if(store){await store.confirm(owner,command,result.meeting);await refreshDrafts();await selection.reload();}setMessage(c.saved);}
  async function resolve(command:CreateMeetingCommand){const result=await api.resolve(campus,command.meeting.meetingDate);if(!result.meeting){setMessage(c.notFound);return;}setConflict({command,meeting:result.meeting});setMessage(c.conflict);}
  async function accept(){if(!conflict||!store||!allowed('view_meeting_records'))throw Error('Unavailable');const result=await api.resolve(campus,conflict.command.meeting.meetingDate);if(!result.meeting)throw Error('Unavailable');await store.confirm(owner,conflict.command,result.meeting);setConflict(null);await refreshDrafts();await selection.reload();setMessage(c.joined);}
  async function importSetup(){if(!store||!allowed('view_meeting_records'))throw Error('Unavailable');const value=parseMeetingSetup(setup);if(!value||value.campusId!==campus)throw Error('Wrong campus');await client!.tick();if(!allowed('view_meeting_records'))throw Error('Expired');
    await store.saveDraft(owner,{action:'create',operationId:Crypto.randomUUID(),campusId:campus,meeting:value,originDeviceId:state.grant!.deviceId,observedAt:new Date().toISOString()});setSetup('');await refreshDrafts();setMessage(c.localSaved);}
  const autoLoad=useRef(()=>{});autoLoad.current=()=>{void act(()=>load());};
  useEffect(()=>{if(initialRequested.current||state.status!=='online'||(Platform.OS!=='web'&&!store))return;initialRequested.current=true;autoLoad.current();},[state.status,store]);
  useEffect(()=>{if(params.create==='1'){setMessage('');setForm('new');router.setParams({create:undefined});}},[params.create,router]);
  useEffect(()=>{if(params.pick==='scan')setSegment('active');},[params.pick]);
  const today=toManilaMeetingDate(new Date().toISOString());
  const visibleRows=rows.filter(meeting=>segment==='all'||meetingView(meeting,today)===segment);
  return <>
    {params.pick==='scan'&&<Card><Body>{design.chooseForScanHint}</Body></Card>}
    <Button icon="plus" label={design.createMeeting} disabled={busy||!allowed('create_meeting')} onPress={()=>{setMessage('');setForm('new');}}/>
    <ActionFeedback message={message} error={message===c.error||message===c.invalid||message===c.conflict} onDismiss={()=>setMessage('')}/>
    {form&&<MeetingForm key={form==='new'?'new':`${form.meeting.id}:${form.action}`} form={form} campus={campus} owner={owner} store={store} api={api}
      onCancel={()=>setForm(null)} onDone={async result=>{setForm(null);setRows([]);setNext(null);await refreshDrafts();if(result){setSegment(meetingView(result.meeting,toManilaMeetingDate(new Date().toISOString())));setRows([result.meeting]);await updateCache([result.meeting]);if(result.status!=='saved')setMessage(c.conflict);else setMessage(c.saved);}else setMessage(c.localSaved);}}/>}
    <View accessibilityRole="tablist" style={{flexDirection:'row',padding:4,borderRadius:16,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,gap:4}}>
      {(['upcoming','active','past']as const).map(view=><Pressable key={view} accessibilityRole="tab" accessibilityLabel={design[view]} accessibilityState={{selected:segment===view}} aria-selected={segment===view} onFocus={()=>setFocusedView(view)} onBlur={()=>setFocusedView(null)}
        onPress={()=>setSegment(view)} style={{flex:1,minHeight:48,alignItems:'center',justifyContent:'center',paddingHorizontal:4,borderWidth:2,borderColor:focusedView===view?colors.focus:'transparent',borderRadius:12,backgroundColor:segment===view?colors.mint:'transparent'}}>
        <Body style={{fontSize:13,fontWeight:'700',color:segment===view?colors.onMint:colors.text}}>{design[view]}{view==='active'?` (${rows.filter(meeting=>meetingView(meeting,today)==='active').length})`:''}</Body></Pressable>)}
    </View>
    {segment==='all'&&<Badge neutral label={design.allMeetings}/>}
    {busy&&<Body muted>{ux.working}</Body>}
    {!busy&&!visibleRows.length&&<Card><Body muted>{design.noMatches}</Body></Card>}
    {visibleRows.map(meeting=><Card key={meeting.id} style={meeting.status==='open'&&meeting.meetingDate===today?{backgroundColor:colors.mint,borderColor:colors.border,borderWidth:1,padding:14,gap:8}:{padding:14,gap:8,borderWidth:1}}>
      <Pressable accessibilityRole="button" accessibilityLabel={expandedMeeting===meeting.id?ux.hideActions:ux.meetingOptions} accessibilityState={{expanded:expandedMeeting===meeting.id}}
        onPress={()=>setExpandedMeeting(value=>value===meeting.id?null:meeting.id)} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:48}}>
        <Icon name="meetings" color={colors.action} size={25}/><View style={{flex:1}}><Body heading style={{fontSize:17,lineHeight:23,fontWeight:'700'}}>{meeting.title}</Body></View>
        <Badge neutral={meeting.status!=='open'} label={meeting.status==='open'?design[meetingView(meeting,today)] : c[meeting.status]}/><Icon name="chevron" color={colors.text} size={18}/>
      </Pressable>
      <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Icon name="meetings" color={colors.text} size={17}/><Body style={{fontSize:13}}>{meetingDay(meeting.meetingDate)}</Body></View>
      <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Icon name="clock" color={colors.muted} size={17}/><Body muted style={{fontSize:12,lineHeight:18}}>{design.scheduleShort}</Body></View>
      {selection.selected?.meeting.id===meeting.id&&<><Badge label={c.selected}/>{summary&&<Body style={{fontSize:13}}>{design.localAttendance}: {summary.totalGathered}</Body>}</>}
      {meeting.status==='open'&&<Button label={design.scan} icon="scan" busy={selecting===meeting.id} disabled={selecting!==null||!allowed('view_meeting_records')||!client!.canAccess('record_attendance',campus)} onPress={()=>{void chooseMeeting(meeting,true);}}/>}
      {expandedMeeting===meeting.id&&<>
      <Body muted style={{fontSize:12}}>{state.grant!.campuses.find(item=>item.id===campus)?.name}</Body>
      {meeting.status==='open'&&<Button label={c.select} busy={selecting===meeting.id} disabled={selecting!==null||!allowed('view_meeting_records')} onPress={()=>{void chooseMeeting(meeting);}}/>}
      {selection.selected?.meeting.id===meeting.id&&<Button label={ux.openScanner} onPress={()=>router.push('/scan')}/>}
      <Body muted style={{fontSize:12}}>{design.scheduleUnavailable}</Body><Body muted style={{fontSize:12}}>{design.meetingStatsUnavailable}</Body><Body muted>{c.confirmed}</Body><Button label={c.share} secondary disabled={busy} onPress={()=>setShown(meeting)}/>
      {meeting.status!=='cancelled'&&allowed('start_meeting')&&<Button label={c.edit} secondary disabled={busy} onPress={()=>{setMessage('');setForm({meeting,action:'edit'});}}/>}
      {meeting.status==='open'&&allowed('close_meeting')&&<Button label={c.close} secondary disabled={busy} onPress={()=>{setMessage('');setForm({meeting,action:'close'});}}/>}
      {meeting.status==='closed'&&allowed('start_meeting')&&<Button label={c.reopen} secondary disabled={busy} onPress={()=>{setMessage('');setForm({meeting,action:'reopen'});}}/>}
      {meeting.status!=='cancelled'&&allowed('close_meeting')&&<Button label={c.cancel} secondary disabled={busy} onPress={()=>{setMessage('');setForm({meeting,action:'cancel'});}}/>}</>}
    </Card>)}
    <Body muted style={{fontSize:11,lineHeight:16}}>{design.loadedMeetings}</Body>
    {next&&<Button label={c.more} disabled={busy} onPress={()=>{void act(()=>load(true));}}/>}
    {!!localNext&&<Button label={c.localMore} disabled={busy} onPress={()=>{void act(()=>local(localNext));}}/>}
    <Button label={toolsOpen?design.hideMeetingTools:design.meetingTools} secondary icon="settings" selected={toolsOpen} onPress={()=>setToolsOpen(value=>!value)}/>
    {toolsOpen&&<Card><CampusSelector/>
      <Button label={design.allMeetings} secondary selected={segment==='all'} onPress={()=>setSegment('all')}/>
      {selection.selected&&<><Body>{selection.selected.meeting.title}</Body><Button label={c.clear} secondary disabled={busy} onPress={()=>{void act(selection.clear);}}/></>}
    <View style={{gap:8}}><Button label={filtersOpen?ux.hideFilters:ux.filters} secondary onPress={()=>setFiltersOpen(value=>!value)}/>{filtersOpen&&<><Body muted>{c.future}</Body><Input label={c.from} value={from} onChange={setFrom} disabled={busy}/><Input label={c.to} value={to} onChange={setTo} disabled={busy}/>
      {(['','open','closed','cancelled']as const).map(value=><Button key={value} label={value?c[value]:c.all} selected={status===value} secondary={status!==value} disabled={busy} onPress={()=>setStatus(value)}/>)}
      </>}<Button label={c.load} busy={busy} busyLabel={ux.working} disabled={busy||!allowed('view_meeting_records')} onPress={()=>{void act(()=>load());}}/>
      {Platform.OS!=='web'&&<><Body muted>{c.localLimit}</Body><Body muted>{c.offlineNote}</Body><Button label={c.cached} secondary disabled={busy||!store} onPress={()=>{void act(()=>local());}}/></>}
    </View>
    </Card>}
    {toolsOpen&&Platform.OS!=='web'&&<Card><Body heading>{c.pending}</Body><Body muted>{c.localLimit}</Body>
      <Input label={c.importLabel} value={setup} onChange={setSetup} disabled={busy}/><Button label={c.importAction} disabled={busy||!store||!setup||!allowed('view_meeting_records')} onPress={()=>{void act(importSetup);}}/>
      {drafts.map(({command})=><View key={command.operationId} style={{gap:10}}><Body>{command.meeting.title}</Body><Body>{command.meeting.meetingDate}</Body><Body>{c.provisional}</Body>
        <Button label={design.scan} icon="scan" disabled={busy||!client!.canAccess('record_attendance',campus)} onPress={()=>{void act(async()=>{await selection.select({meeting:provisional(owner,command),provisional:true});router.setParams({pick:undefined});router.push('/scan');});}}/>
        <Button label={c.select} secondary disabled={busy} onPress={()=>{void act(()=>selection.select({meeting:provisional(owner,command),provisional:true}));}}/>
        <Button label={c.share} secondary disabled={busy} onPress={()=>setShown(provisional(owner,command))}/>
        {allowed('create_meeting')&&<Button label={c.submit} disabled={busy} onPress={()=>{void act(()=>submit(command));}}/>}
        <Button label={c.resolve} secondary disabled={busy} onPress={()=>{void act(()=>resolve(command));}}/>
      </View>)}
    </Card>}
    {conflict&&<Card><Body>{c.conflict}</Body><Body>{conflict.meeting.title}</Body><Body>{conflict.meeting.meetingDate}</Body><Body>{c[conflict.meeting.status]}</Body>
      <Button label={c.accept} disabled={busy} onPress={()=>{void act(accept);}}/></Card>}
    {shown&&<Setup meeting={shown} onClose={()=>setShown(null)}/>}
  </>;
}
function MeetingForm({form,campus,owner,store,api,onCancel,onDone}:{form:'new'|{meeting:Meeting;action:'edit'|'close'|'cancel'|'reopen'};campus:string;owner:string;store:MeetingStore|null;api:MeetingApi;onCancel:()=>void;
  onDone:(result:Awaited<ReturnType<MeetingApi['command']>>|null)=>Promise<void>}){
  const{client,state}=useAuth();const[title,setTitle]=useState(form==='new'?c.defaultTitle:form.meeting.title);const[date,setDate]=useState(form==='new'?toManilaMeetingDate(new Date().toISOString()):form.meeting.meetingDate);
  const[reason,setReason]=useState('');const[pending,setPending]=useState<MeetingCommand|null>(null);const[busy,setBusy]=useState(false);const[error,setError]=useState('');
  const saving=useRef(false);
  async function save(local=false){if(saving.current)return;const permission=form==='new'?'create_meeting':form.action==='edit'||form.action==='reopen'?'start_meeting':'close_meeting';if(!client!.canAccess(permission,campus)){setError(c.error);return;}saving.current=true;setBusy(true);setError('');
    try{const parsed=meetingCommandSchema.safeParse(pending??(form==='new'?{action:'create',operationId:Crypto.randomUUID(),campusId:campus,originDeviceId:state.grant!.deviceId,observedAt:new Date().toISOString(),meeting:{id:Crypto.randomUUID(),campusId:campus,title,meetingDate:date}}
      :{action:form.action,operationId:Crypto.randomUUID(),campusId:campus,meetingId:form.meeting.id,expectedVersion:form.meeting.version,reason,...(form.action==='edit'?{title}:{})}));
      if(!parsed.success){setError(c.invalid);return;}const command=parsed.data;setPending(command);
      if(local){await client!.tick();if(!store||command.action!=='create'||!client!.canAccess('start_meeting',campus))throw Error('Unavailable');await store.saveDraft(owner,command);await onDone(null);}
      else await onDone(await api.command(command));
    }catch{setError(c.error);}finally{saving.current=false;setBusy(false);}}
  return <Card><Body heading>{form==='new'?c.start:c[form.action]}</Body>
    {(form==='new'||form.action==='edit')&&<Input label={c.name} value={title} onChange={setTitle} disabled={busy||!!pending}/>}
    {form==='new'?<Input label={c.date} value={date} onChange={setDate} disabled={busy||!!pending}/>:<Input label={c.reason} value={reason} onChange={setReason} disabled={busy||!!pending}/>}
    <ActionFeedback message={error} error onDismiss={()=>setError('')}/><Body muted>{c.retry}</Body>
    <Button busy={busy} label={form==='new'?c.save:c.confirm} disabled={busy} onPress={()=>{void save();}}/>
    {form==='new'&&Platform.OS!=='web'&&client?.canAccess('start_meeting',campus)&&<Button label={c.createOffline} secondary disabled={busy||!store} onPress={()=>{void save(true);}}/>}
    <Button label={c.cancelForm} secondary disabled={busy} onPress={onCancel}/>
  </Card>;
}
function Setup({meeting,onClose}:{meeting:Meeting;onClose:()=>void}){
  const code=useMemo(()=>formatMeetingSetup(meetingCreation(meeting)),[meeting]);const matrix=useMemo(()=>meetingSetupMatrix(code),[code]);const[message,setMessage]=useState('');
  let path='';matrix.forEach((row,r)=>row.forEach((dark,col)=>{if(dark)path+=`M${col+4} ${r+4}h1v1h-1z`;}));
  async function share(){try{if(Platform.OS==='web')await navigator.clipboard.writeText(code);else await Share.share({message:code});setMessage(c.shared);}catch{setMessage(c.error);}}
  return <Card><Body heading>{c.share}</Body><Body>{c.setupNote}</Body><Svg accessibilityLabel="Campus Meeting setup QR" width="100%" height={300} viewBox={`0 0 ${matrix.length+8} ${matrix.length+8}`}>
    <Rect width={matrix.length+8} height={matrix.length+8} fill="#fff"/><Path d={path} fill="#000"/></Svg>
    <Body selectable>{code}</Body><Button label={c.shareAction} onPress={()=>{void share();}}/><ActionFeedback message={message} error={message===c.error||message===c.invalid||message===c.conflict} onDismiss={()=>setMessage('')}/>
    <Button label={c.cancelForm} secondary onPress={onClose}/></Card>;
}
const meetingCreation=(meeting:Meeting)=>({id:meeting.id,campusId:meeting.campusId,title:meeting.title,meetingDate:meeting.meetingDate});
