'use client';
import {ActionFeedback} from '../components/action-feedback';

import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { qrPrintCopy as c, studentCopy, type QrPrintRecord } from '@campuslife/shared';
import { type StickerSize } from '@campuslife/qr-print';
import { StudentApi } from '@campuslife/student-client';
import { SessionError } from '@campuslife/auth-client';
import { useAuth } from '../auth/auth-provider';
import { Screen } from '../components/screen';
import { Body, Button, Card } from '../components/ui';
import { openRegistrationQueue } from '../students/queue';
import { clearPrintSelection, printSelection } from '../qr/selection';
import { PrintPreview } from '../qr/print-preview';

export default function QrScreen() {
  const { client, state } = useAuth(); const router = useRouter(); const campusId = state.selectedCampusId;
  const usable = campusId && client?.canDisplayStudentCache(campusId) && state.grant;
  return <Screen title={c.title} description={c.note} back>
    {usable ? <QrWorkspace key={`${state.grant!.userId}:${campusId}`} owner={state.grant!.userId} campusId={campusId} />
      : <Card><Body>{c.empty}</Body><Button label={studentCopy.account} onPress={() => router.push('/account')} /></Card>}
  </Screen>;
}
function QrWorkspace({ owner, campusId }: { owner: string; campusId: string }) {
  const { client } = useAuth();
  const initial = useMemo(() => printSelection(owner, campusId), [owner, campusId]);
  const [records, setRecords] = useState<QrPrintRecord[]>(initial?.records ?? []);
  const [selected, setSelected] = useState<string[]>(initial?.records.map(record => record.id) ?? []);
  const [provisional, setProvisional] = useState(initial?.provisional ?? false);
  const [cacheCursor, setCacheCursor] = useState<string | undefined>(undefined);
  const [size, setSize] = useState<StickerSize>('default'); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const api = useMemo(() => new StudentApi(client!), [client]);
  const canPrint = client!.canAccess('generate_qr_stickers', campusId);
  useEffect(() => () => clearPrintSelection(owner, campusId), [owner, campusId]);
  async function cached(after?: string) {
    setBusy(true); setError('');
    try {
      if (!client!.canAccess('generate_qr_stickers', campusId)) throw Error('Unauthorized');
      const queue = await openRegistrationQueue(); const page = await queue.cachedQr(owner, campusId, after);
      setRecords(page); setSelected([]); setProvisional(false); setCacheCursor(page.length === 100 ? page.at(-1)?.id : undefined);
    } catch { setError(c.error); } finally { setBusy(false); }
  }
  async function refresh() {
    if (!selected.length || provisional) return;
    setBusy(true); setError('');
    try {
      const result = await api.qrBatch(campusId, selected);
      if (Platform.OS !== 'web') await (await openRegistrationQueue()).cacheQr(owner, campusId, result.records);
      setRecords(result.records);
    } catch (failure) {
      if (failure instanceof SessionError && failure.kind === 'denied') {
        setRecords([]); setSelected([]);
        if (Platform.OS !== 'web') {
          try { const queue = await openRegistrationQueue(); for (const id of selected) await queue.invalidateQr(owner, campusId, id); }
          catch { /* Keep the current view cleared; storage failure cannot guarantee durable invalidation. */ }
        }
      }
      setError(c.error);
    } finally { setBusy(false); }
  }
  const chosen = useMemo(() => records.filter(record => selected.includes(record.id)), [records, selected]);
  return <>
    <Card><Body>{provisional ? c.provisional : c.offline}</Body>
      {Platform.OS !== 'web' && <Button label={c.cached} disabled={busy || !canPrint} onPress={() => { void cached(); }} />}
      {Platform.OS !== 'web' && <Body muted>{c.cacheHint}</Body>}
      {!!cacheCursor && <Button label={c.nextCached} disabled={busy || !canPrint} onPress={() => { void cached(cacheCursor); }} />}
      <Button label={c.refresh} disabled={busy || !canPrint || !selected.length || provisional} onPress={() => { void refresh(); }} />
      <Button label={c.clear} secondary disabled={busy} onPress={() => setSelected([])} />
      {records.map(record => <Button key={record.id} label={record.fullName} selected={selected.includes(record.id)} secondary={!selected.includes(record.id)}
        disabled={busy || !canPrint} onPress={() => setSelected(current => current.includes(record.id) ? current.filter(id => id !== record.id) : [...current, record.id])} />)}
      {!records.length && <Body>{c.empty}</Body>}
    </Card>
    <ActionFeedback message={error} error onDismiss={()=>setError('')}/>
    <Card><Button label={c.defaultSize} selected={size === 'default'} secondary={size !== 'default'} onPress={() => setSize('default')} />
      <Button label={c.alternativeSize} selected={size === 'alternative'} secondary={size !== 'alternative'} onPress={() => setSize('alternative')} />
      {chosen.length !== 1 && <Body muted>{c.limited}</Body>}
    </Card>
    {chosen.length > 0 && canPrint && <PrintPreview records={chosen} size={size} authorize={() => client!.state.grant?.userId === owner &&
      client!.state.selectedCampusId === campusId && client!.canAccess('generate_qr_stickers', campusId)} />}
  </>;
}
