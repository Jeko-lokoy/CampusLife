'use client';
import { useCallback,useEffect,useRef,useState } from 'react';
import { AppState,Linking,View,Pressable,useWindowDimensions } from 'react-native';
import { useFocusEffect,useRouter } from 'expo-router';
import { CameraView,useCameraPermissions } from 'expo-camera';
import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Crypto from 'expo-crypto';
import { mobileDesignCopy as design,scanPageSchema,syncCopy,scannerCopy as c,mobileWorkflowCopy as ux,terminology as t,type AttendanceSummary } from '@campuslife/shared';
import { type AttendanceStore,type CaptureResult } from '@campuslife/attendance-client';
import { useAuth } from '../auth/auth-provider';
import { useMeeting } from '../meetings/provider';
import { ActionFeedback } from '../components/action-feedback';
import { Screen } from '../components/screen';
import { Body,Button,Card,Badge,EmptyState } from '../components/ui';
import { SyncStatusIndicator } from '../components/design';
import { Icon } from '../components/icon';
import { QRScannerFrame,SuccessFeedback } from '../components/scanner-frame';
import { useAppTheme } from '../theme/theme-provider';
import { openAttendanceStore } from './store';
import { useSync } from '../sync/context';

export default function ScannerScreen(){
  const{client,state}=useAuth();const router=useRouter();const{selected}=useMeeting();const campus=state.selectedCampusId;
  return <Screen icon="scan" title={c.title} description={design.scannerIntro}>{campus&&state.grant&&client?.canDisplayStudentCache(campus)
    ?<Workspace key={`${state.grant.userId}:${campus}`} owner={state.grant.userId} campus={campus} selectedId={selected?.meeting.id} selectedTitle={selected?.meeting.title} selectedDate={selected?.meeting.meetingDate}/>
    :<Card><Body>{c.setup}</Body><Button label={design.account} onPress={()=>router.push('/account')}/></Card>}</Screen>;
}
function Workspace({owner,campus,selectedId,selectedTitle,selectedDate}:{owner:string;campus:string;selectedId?:string;selectedTitle?:string;selectedDate?:string}){
  const{colors}=useAppTheme();const{height}=useWindowDimensions();const[torch,setTorch]=useState(false);const[facing,setFacing]=useState<'back'|'front'>('back');
  const router=useRouter();const[detailsOpen,setDetailsOpen]=useState(false),[cachedCount,setCachedCount]=useState<number|null>(null);const preparationBusy=useRef(false);
  const{client,state}=useAuth();const[store,setStore]=useState<AttendanceStore|null>(null);const[permission,requestPermission]=useCameraPermissions();
  const sync=useSync();
  const[focused,setFocused]=useState(false);const[foreground,setForeground]=useState(AppState.currentState==='active');
  const[running,setRunning]=useState(false);const[preparing,setPreparing]=useState(false);const[after,setAfter]=useState<string|null>(null);
  const[message,setMessage]=useState('');const[result,setResult]=useState<CaptureResult|null>(null);const[summary,setSummary]=useState<AttendanceSummary|null>(null);
  const[records,setRecords]=useState<Awaited<ReturnType<AttendanceStore['recent']>>>([]);
  const captureBusy=useRef(false);const last=useRef({data:'',at:0});const mounted=useRef(true);
  const currentSelection=useRef(selectedId);currentSelection.current=selectedId;
  const player=useAudioPlayer(require('../../assets/sounds/attendance.wav'));
  useEffect(()=>{mounted.current=true;void openAttendanceStore().then(value=>{if(mounted.current)setStore(value);}).catch(()=>setMessage(c.storage));return()=>{mounted.current=false;};},[]);
  useFocusEffect(useCallback(()=>{setFocused(true);return()=>{setFocused(false);setRunning(false);};},[]));
  useEffect(()=>{const listener=AppState.addEventListener('change',next=>{setForeground(next==='active');if(next!=='active')setRunning(false);});return()=>listener.remove();},[]);
  useEffect(()=>{setSummary(null);setResult(null);setRecords([]);setRunning(false);},[selectedId]);
  useEffect(()=>{let active=true;if(store&&selectedId)void store.summary(owner,campus,selectedId).then(value=>{if(active)setSummary(value);}).catch(()=>{if(active)setMessage(c.storage);});return()=>{active=false;};},[store,selectedId,owner,campus,sync.lastAt]);
  useEffect(()=>{let active=true;if(store)void store.readiness(owner,campus).then(value=>{if(active)setCachedCount(value.cachedStudents);}).catch(()=>{});return()=>{active=false;};},[store,owner,campus,sync.lastAt,preparing]);
  useEffect(()=>{if(!running||!focused||!foreground||facing!=='back')setTorch(false);},[running,focused,foreground,facing]);
  const allowed=Boolean(selectedId&&client?.canRecordOfflineAttendance(campus));
  async function prepare(more=false){if(!store||!client||preparationBusy.current)return;preparationBusy.current=true;setPreparing(true);setMessage('');try{
    const page=scanPageSchema.parse(await client.authorizedCall('scanStudentPageCall',{campusId:campus,...(more&&after?{after}:{})}));
    if(!client.canAccess('record_attendance',campus))throw Error('Denied');await store.cache(owner,campus,page.students);setAfter(page.next);setMessage(c.prepared);
  }catch{setMessage(c.prepareError);}finally{preparationBusy.current=false;setPreparing(false);}}
  async function capture(data:string){
    if(captureBusy.current||!running||!focused||!foreground||!allowed||!selectedId||!store||!client)return;
    const now=Date.now();if(last.current.data===data&&now-last.current.at<1500)return;last.current={data,at:now};captureBusy.current=true;
    try{await client.tick();const grant=client.state.grant;if(!grant||!client.canRecordOfflineAttendance(campus)){setMessage(c.deniedAccess);setRunning(false);return;}
      const saved=await store.capture({owner,campusId:campus,expectedMeetingId:selectedId,deviceId:grant.deviceId,payload:data,recordId:Crypto.randomUUID(),operationId:Crypto.randomUUID(),observedAt:new Date().toISOString(),authorizationIssuedAt:grant.issuedAt,
        authorized:()=>client.state.grant?.userId===owner&&client.canRecordOfflineAttendance(campus)});
      if(mounted.current&&currentSelection.current===selectedId){setResult(saved);setMessage(saved.status==='saved'?c.saved:c[saved.status]);}
      if(saved.status==='saved'){
        // Persistence has committed. Feedback failure must never change or repeat it.
        try{await player.seekTo(0);player.play();await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);}catch{if(mounted.current)setMessage(c.feedbackUnavailable);}
        if(selectedId){try{const totals=await store.summary(owner,campus,selectedId);if(mounted.current&&currentSelection.current===selectedId)setSummary(totals);}catch{if(mounted.current&&currentSelection.current===selectedId)setMessage(c.summaryUnavailable);}}
      }
    }catch{if(mounted.current)setMessage(c.storage);}finally{captureBusy.current=false;}
  }
  const pickMeeting=()=>{setRunning(false);router.push({pathname:'/meetings',params:{pick:'scan'}});};
  const notice=result?.status==='saved'&&message===c.saved?`${result.student.fullName}\n${design.timeIn}: ${result.timeIn}\n${c.savedNotice}`:message;
  if(!selectedId)return <><ActionFeedback message={message} error onDismiss={()=>setMessage('')}/><EmptyState icon="meetings" title={design.chooseForScan} description={design.chooseForScanHint}>
    <Button label={ux.chooseMeeting} icon="meetings" onPress={pickMeeting}/></EmptyState></>;
  return <>
    <ActionFeedback message={notice} error={message===c.storage||message===c.deniedAccess||message===c.cameraError||message===c.prepareError||Boolean(result&&result.status!=='saved'&&message===c[result.status])} autoDismiss={message===c.storage||message===c.deniedAccess||message===c.cameraError?0:4500} onDismiss={()=>setMessage('')}/>
    <Card><View style={{flexDirection:'row',alignItems:'center',gap:10}}><Icon name="meetings" color={colors.action} size={24}/><View style={{flex:1}}><Body heading style={{fontSize:17,fontWeight:'700'}}>{selectedTitle}</Body>
      <Body muted style={{fontSize:12}}>{state.grant?.campuses.find(item=>item.id===campus)?.name} / {selectedDate}</Body></View><Badge label={design.timeIn}/></View>
      {!running&&<Button secondary label={design.changeMeeting} icon="meetings" onPress={pickMeeting}/>}
    </Card>
    {!running&&cachedCount===0&&<Card><Body>{design.downloadHint}</Body><Button label={c.prepare} busy={preparing} busyLabel={ux.preparing} disabled={!store||preparing} onPress={()=>{void prepare();}}/></Card>}
    {!running&&after&&<Button label={c.more} busy={preparing} disabled={preparing} onPress={()=>{void prepare(true);}}/>}
    {!permission?.granted&&<Card><Body>{c.denied}</Body><Button label={c.permission} disabled={!permission?.canAskAgain} onPress={()=>{void requestPermission().catch(()=>setMessage(c.denied));}}/>
      {!permission?.canAskAgain&&<Button label={c.settings} onPress={()=>{void Linking.openSettings().catch(()=>setMessage(c.denied));}}/>}</Card>}
    <Button label={running?c.stop:c.start} disabled={!allowed||!store||!permission?.granted||preparing} onPress={()=>setRunning(value=>!value)}/>
    {running&&focused&&foreground&&allowed&&permission?.granted&&<View style={{gap:12}}>
      <View style={{height:Math.min(420,Math.max(300,height*0.44)),borderRadius:16,overflow:'hidden',backgroundColor:'#0F172A'}}><CameraView style={{flex:1}} facing={facing} enableTorch={torch&&facing==='back'} barcodeScannerSettings={{barcodeTypes:['qr']}}
        onBarcodeScanned={event=>{void capture(event.data);}} onMountError={()=>{setMessage(c.cameraError);setRunning(false);}}/><QRScannerFrame/>
        <View pointerEvents="box-none" style={{position:'absolute',top:12,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
          <Pressable accessibilityRole="button" accessibilityLabel={design.torch} accessibilityState={{selected:torch,disabled:facing!=='back'}} disabled={facing!=='back'} onPress={()=>setTorch(value=>!value)}
            style={{width:48,height:48,borderRadius:24,backgroundColor:torch?colors.action:'#FFFFFF33',alignItems:'center',justifyContent:'center'}}><Icon name="flash" color="#FFFFFF" size={24}/></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={design.switchCamera} onPress={()=>{setTorch(false);setFacing(value=>value==='back'?'front':'back');}}
            style={{width:48,height:48,borderRadius:24,backgroundColor:'#FFFFFF33',alignItems:'center',justifyContent:'center'}}><Icon name="sync" color="#FFFFFF" size={24}/></Pressable>
        </View></View>
      <Card style={{backgroundColor:colors.surfaceAlt,flexDirection:'row',alignItems:'center'}}><Icon name="qr" color={colors.action} size={30}/><View style={{flex:1}}><Body style={{fontSize:13}}>{design.scanInstruction}</Body></View></Card>
    </View>}
    {result?.status==='saved'&&<SuccessFeedback key={result.timeIn+result.student.id}><Card style={{backgroundColor:colors.mint,borderColor:colors.action}}><Badge label={design.saved}/><Body heading>{result.student.fullName}</Body><Body>{t[result.student.classification]}</Body>
      <Body>{result.classification==='first_time'?c.newOne:c.returning}</Body><Body>{result.timeIn}</Body><Body>{c.provisional}</Body><Body>{c.savedNotice}</Body></Card></SuccessFeedback>}
    {summary&&<Card><Body heading>{c.total}: {summary.totalGathered}</Body><Body>{t.studentSaints}: {summary.studentSaints}</Body><Body>{t.gospelFriends}: {summary.gospelFriends}</Body>
      <Body>{t.newOnes}: {summary.newOnes}</Body><Body>{t.returningOnes}: {summary.returningOnes}</Body><Body muted>{c.provisional}</Body></Card>}
    {!running&&<Button label={detailsOpen?ux.hideDetails:design.offlinePreparation} secondary icon="settings" onPress={()=>setDetailsOpen(value=>!value)}/>}
    {!running&&detailsOpen&&<Card><Body heading>{design.offlinePreparation}</Body><Body muted>{design.localRecords}: {cachedCount??'...'}</Body>
      {cachedCount!==0&&<Button label={c.prepare} busy={preparing} busyLabel={ux.preparing} disabled={!store||preparing} onPress={()=>{void prepare();}}/>}
      <Body>{c.cacheNote}</Body><Body muted>{c.pendingNote}</Body><Body muted>{design.timeOutUnavailable}</Body><SyncStatusIndicator/>
    </Card>}
    <Button label={c.recent} secondary disabled={!allowed||!store||running} onPress={()=>{if(store&&selectedId)void store.recent(owner,campus,selectedId).then(setRecords).catch(()=>setMessage(c.storage));}}/>
    {!!records.length&&<Card><Body muted>{c.recentNote}</Body>{records.map(record=><View key={record.id} style={{gap:4,paddingVertical:8}}><Body>{record.name}</Body><Body>{t[record.classification]} / {t[record.attendanceClassification]}</Body><Body>{record.timeIn}</Body><Body muted>{record.delivery==='accepted'?syncCopy.confirmed:record.delivery==='review'?syncCopy.uploaded:record.delivery==='rejected'?syncCopy.rejected:c.pending}</Body></View>)}</Card>}
  </>;
}
