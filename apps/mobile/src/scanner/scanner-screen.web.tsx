'use client';

import { authCopy,mobileDesignCopy as design,scannerCopy, mobileCopy as copy } from '@campuslife/shared';
import {useRouter} from 'expo-router';
import {useAuth} from '../auth/auth-provider';
import {useMeeting} from '../meetings/provider';
import { Screen } from '../components/screen';
import { Badge, Body, Button, Card, EmptyState, InfoCard, KeyValue } from '../components/ui';

export default function ScanScreen() {
  const router=useRouter();const{selected}=useMeeting();const{state}=useAuth();
  return <Screen title={copy.scan.title} description={scannerCopy.nativeOnly}>
    <EmptyState icon="scan" title={copy.scan.emptyTitle} description={copy.scan.emptyBody}>
      <Badge label={copy.common.setupNeeded} />
    </EmptyState>
    <Card><Body heading>{selected?.meeting.title??design.chooseForScan}</Body>
      <Button label={selected?design.changeMeeting:design.chooseForScan} icon="meetings" onPress={()=>router.push({pathname:'/meetings',params:{pick:'scan'}})}/>
      <KeyValue label={copy.scan.account} value={authCopy[state.status]} />
      <KeyValue label={copy.scan.campus} value={state.grant?.campuses.find(campus=>campus.id===state.selectedCampusId)?.name??copy.scan.notSetUp} />
      <KeyValue label={copy.scan.meeting} value={selected?.meeting.title??copy.scan.notSetUp} last />
    </Card>
    <Button label={copy.scan.action} icon="scan" disabled />
    <Body muted style={{ fontSize: 12, textAlign: 'center', marginTop: -12 }}>{copy.scan.availability}</Body>
    <InfoCard icon="shield" title={copy.scan.localTitle} body={copy.scan.localBody} />
  </Screen>;
}
