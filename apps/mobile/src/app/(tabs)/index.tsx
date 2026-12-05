 'use client';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { syncCopy, scannerCopy, authCopy, mobileWorkflowCopy as ux, mobileCopy as copy, mobileDesignCopy as c, terminology as t, toManilaMeetingDate } from '@campuslife/shared';
import { Icon } from '../../components/icon';
import { Screen } from '../../components/screen';
import { Badge, Body, Button, Card, KeyValue, SectionHeading } from '../../components/ui';
import { CampusSelector, GradientCard, StatCard, SyncStatusIndicator } from '../../components/design';
import { useAppTheme } from '../../theme/theme-provider';
import { useAuth } from '../../auth/auth-provider';
import { useMeeting } from '../../meetings/provider';
import { useLocalSummary, useLocalReadiness } from '../../scanner/use-local-summary';
import { useSync } from '../../sync/context';

export default function HomeScreen() {
  const { colors }=useAppTheme();const {client,state}=useAuth();const router=useRouter();const{selected}=useMeeting();
  const summary=useLocalSummary(selected?.meeting.id),readiness=useLocalReadiness(),sync=useSync();
  const[now,setNow]=useState(()=>new Date());const[details,setDetails]=useState(false);
  useFocusEffect(useCallback(()=>{setNow(new Date());const timer=setInterval(()=>setNow(new Date()),60000);return()=>clearInterval(timer);},[]));
  const greeting=now.getHours()<12?c.morning:now.getHours()<18?c.afternoon:c.evening;
  const today=selected?.meeting.meetingDate===toManilaMeetingDate(now.toISOString());
  const campus=state.selectedCampusId;
  const readinessLabel=!state.grant?ux.needAccount:!selected?ux.needMeeting:!readiness?ux.phoneSetup:readiness.cachedStudents===0?ux.needStudents:ux.meetingSelected;
  return <Screen>
    <GradientCard banner><Body heading headingLevel={1} style={{color:colors.onHero,fontSize:25,lineHeight:31,fontWeight:'800'}}>{greeting}!</Body>
      <Body style={{color:colors.onHero,fontSize:13,lineHeight:19}}>{c.manage}</Body>
    </GradientCard>
    <CampusSelector/>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}><SectionHeading title={c.overview}/><Badge neutral label={authCopy[state.status]}/></View>
    <View style={styles.grid}>
      <StatCard label={c.registered} value={null} icon="students" accent="blue" hint={c.unavailable}/>
      <StatCard label={c.present} value={today&&summary?summary.totalGathered:null} icon="check" accent="action" hint={today?c.localAttendance:c.unavailable}/>
      <StatCard label={t.studentSaints} value={summary?.studentSaints??null} icon="heart" accent="purple" hint={c.selectedMeeting}/>
      <StatCard label={t.gospelFriends} value={summary?.gospelFriends??null} icon="students" accent="amber" hint={c.selectedMeeting}/>
    </View>
    <Body muted style={styles.note}>{c.localNote}</Body>
    {selected?<GradientCard><View style={{flexDirection:'row',alignItems:'center',gap:10}}><Icon name="meetings" color={colors.onHero} size={25}/><View style={{flex:1}}>
      <Body heading style={{color:colors.onHero,fontSize:17,lineHeight:23,fontWeight:'700'}}>{selected.meeting.title}</Body><Body style={{color:colors.heroMuted,fontSize:12}}>{c.localAttendance}</Body></View><Badge label={selected.meeting.status}/></View>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Body style={{color:colors.onHero,fontSize:30,lineHeight:36,fontWeight:'800'}}>{summary?.totalGathered??'\u2014'}</Body>
      <Body style={{color:colors.heroMuted,fontSize:12}}>{selected.meeting.meetingDate}</Body></View>
      <Body style={{color:colors.heroMuted,fontSize:11,lineHeight:16}}>{c.progressUnavailable}</Body>
    </GradientCard>:<Card><Body muted>{copy.home.noMeeting}</Body><Button secondary label={ux.chooseMeeting} onPress={()=>router.push('/meetings')}/></Card>}
    <View style={{gap:8}}>
      <Button label={c.scan} icon="scan" onPress={()=>router.push('/scan')}/>
      <View style={{flexDirection:'row',gap:12}}><View style={{flex:1}}><Button label={c.newMeeting} icon="meetings" secondary disabled={!campus||!client?.canAccess('create_meeting',campus)} onPress={()=>router.push('/meetings?create=1')}/></View>
      <View style={{flex:1}}><Button label={c.add} icon="plus" secondary disabled={!campus||!client?.canAccess('register_student',campus)} onPress={()=>router.push('/students?create=1')}/></View></View>
    </View><Button secondary label={c.deviceDetails} selected={details} onPress={()=>setDetails(value=>!value)}/>
    {details&&<><SyncStatusIndicator/><Body muted style={styles.note}>{c.registeredHint} {c.todayHint}</Body><SectionHeading title={copy.home.readiness}/><Card><Badge label={readinessLabel}/>
      <KeyValue label={authCopy.title} value={authCopy[state.status]}/>
      <KeyValue label={copy.home.cachedStudents} value={readiness?String(readiness.cachedStudents):copy.home.cachedStudentsValue}/>
      <KeyValue label={syncCopy.last} value={sync.lastAt?new Date(sync.lastAt).toLocaleString():copy.home.lastSyncValue}/>
      <KeyValue label={copy.home.pendingSync} value={readiness?String(readiness.pendingOperations):copy.home.pendingSyncValue} last/>
    </Card><Body muted style={styles.note}>{scannerCopy.pendingNote}</Body></>}
  </Screen>;
}
const styles=StyleSheet.create({grid:{flexDirection:'row',flexWrap:'wrap',gap:8},note:{fontSize:12,lineHeight:19}});
