'use client';

import { useEffect, useMemo, useState,useRef } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { mobileDesignCopy as design, qrPrintCopy as q, studentCopy as c,mobileWorkflowCopy as ux, studentCommandSchema, studentClassificationLabels, brotherSisterLabels, type BrotherSister, type StudentCommand,
  encodeQrRandomBytes, type StudentView, type StudentClassification, type StudentQuery, type Permission } from '@campuslife/shared';
import { StudentApi, type RegistrationDraft, type RegistrationQueue } from '@campuslife/student-client';
import { useAuth } from '../auth/auth-provider';
import { Icon } from '../components/icon';
import { ActionFeedback } from '../components/action-feedback';
import { Screen } from '../components/screen';
import { Body, Button, Card, Badge } from '../components/ui';
import { fontFamily } from '../theme/fonts';
import { useAppTheme } from '../theme/theme-provider';
import { openRegistrationQueue } from './queue';
import { setPrintSelection } from '../qr/selection';
import { CampusSelector, FilterChips, InitialsAvatar } from '../components/design';
import { ReplacePanel } from '../qr/replace-panel';

function Input({ label, value, onChange, disabled = false, hideLabel=false }: { label: string; value: string; onChange: (text: string) => void; disabled?: boolean; hideLabel?:boolean }) {
  const { colors } = useAppTheme();
  return <View style={{ gap: 6 }}>{!hideLabel&&<Body>{label}</Body>}<TextInput placeholder={hideLabel?label:undefined} placeholderTextColor={colors.muted} accessibilityLabel={label} value={value} onChangeText={onChange}
    editable={!disabled} autoCorrect={false} style={{ fontFamily, minHeight: 52, borderWidth: 1, borderColor: colors.border, color: colors.text,
      backgroundColor: colors.surface, borderRadius: 14, padding: 12 }} /></View>;
}
function Classifications({ value, onChange, allowAll = false, disabled = false }: {
  value: string; onChange: (value: '' | StudentClassification) => void; allowAll?: boolean; disabled?: boolean;
}) {
  return <View style={{ gap: 8 }}>{allowAll && <Button secondary={value !== ''} selected={value === ''} label={c.all} disabled={disabled} onPress={() => onChange('')} />}
    {(['student_saint', 'gospel_friend'] as const).map(key => <Button key={key} label={studentClassificationLabels[key]}
      secondary={value !== key} selected={value === key} disabled={disabled} onPress={() => onChange(key)} />)}</View>;
}

export function StudentScreen() {
  const { client, state } = useAuth(); const router = useRouter();
  const campusId = state.selectedCampusId;const [newRequest,setNewRequest]=useState(0);
  const hasSession = client && campusId && state.grant && client.canDisplayStudentCache(campusId);
  return <Screen icon="students" title={c.title} description={c.intro} scrollToTopKey={newRequest} floatingAction={hasSession?<Button label={c.add} icon="plus" iconOnly disabled={!client?.canAccess('register_student',campusId)} onPress={()=>setNewRequest(value=>value+1)}/>:undefined}>
    {hasSession ? <Workspace key={`${state.grant!.userId}:${campusId}`} campusId={campusId} newRequest={newRequest} />
      : <Card><Body>{c.signIn}</Body><Button label={c.account} onPress={() => router.push('/account')} /><Button label={c.add} disabled /></Card>}
  </Screen>;
}

function Workspace({ campusId, newRequest }: { campusId: string;newRequest:number }) {
  const { client, state } = useAuth();
  const router = useRouter();
  const params=useLocalSearchParams<{create?:string}>();
  const{colors}=useAppTheme();
  const api = useMemo(() => new StudentApi(client!), [client]);
  const [queue, setQueue] = useState<RegistrationQueue | null>(null);
  const [drafts, setDrafts] = useState<RegistrationDraft[]>([]);
  const [rows, setRows] = useState<StudentView[]>([]);
  const [cursor, setCursor] = useState<{ name: string; id: string } | null>(null);
  const [prefix, setPrefix] = useState(''); const [grade, setGrade] = useState('');
  const [classification, setClassification] = useState<'' | StudentClassification>('');
  const [brotherSister, setBrotherSister] = useState<BrotherSister | 'unspecified' | ''>('');
  const [draftClassification, setDraftClassification] = useState<Record<string, BrotherSister>>({});
  const [active, setActive] = useState(true);
  const [query, setQuery] = useState<StudentQuery | null>(null);
  const [filtersOpen,setFiltersOpen]=useState(false),[expandedStudent,setExpandedStudent]=useState<string|null>(null);
  const actionRunning=useRef(false),initialRequested=useRef(false),mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const [loadingStudents,setLoadingStudents]=useState(false);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const [form, setForm] = useState<'new' | StudentView | null>(null);
  const [mode, setMode] = useState<'edit' | 'classify' | 'archive'>('edit');
  const [history, setHistory] = useState<Awaited<ReturnType<StudentApi['history']>> | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [replacement, setReplacement] = useState<StudentView | null>(null);
  const allowed = (permission: Permission) => client!.canAccess(permission, campusId);
  const owner = state.grant!.userId;
  const refreshDrafts = async (target = queue) => {
    if (target && allowed('view_students')) setDrafts(await target.list(owner, campusId));
  };
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    void openRegistrationQueue().then(async q => {
      const records = await q.list(owner, campusId);
      if (mounted) { setQueue(q); setDrafts(records); }
    }).catch(() => { if (mounted) setMessage(c.error); });
    return () => { mounted = false; };
  }, [owner, campusId]);
  async function act(task: () => Promise<void>,loadingList=false) {
    if(actionRunning.current)return;actionRunning.current=true;setLoadingStudents(loadingList);setBusy(true); setMessage('');
    try { await task(); } catch { if(mounted.current)setMessage(c.error); } finally { actionRunning.current=false;if(mounted.current){setBusy(false);setLoadingStudents(false);} }
  }
  async function load(next = false) {
    const parameters: StudentQuery = next && query ? { ...query, cursor: cursor ?? undefined }
      : { campusId, prefix, gradeLevel: grade.trim() || undefined, classification: classification || undefined, brotherSister: brotherSister || undefined, active };
    const result = await api.list(parameters);
    setQuery(parameters); setRows(current => next ? [...current, ...result.students.filter(row => !current.some(old => old.id === row.id))] : result.students);
    setCursor(result.next);
    if (!result.students.length && !result.next && (!next || !rows.length)) setMessage(c.empty);
  }
  async function submit(draft: RegistrationDraft) {
    let command = draft.command;
    if (!allowed('register_student') || !queue) throw new Error('Unauthorized');
    if (!command.student.brotherSister) {
      const selectedClassification = draftClassification[command.operationId];
      if (!selectedClassification) { setMessage(c.chooseBrotherSister); return; }
      command = await queue.classifyLegacyDraft(owner, command, selectedClassification);
      await refreshDrafts();
    }
    if (draft.status === 'duplicate') command = await queue.acknowledge(owner, command);
    const result = await api.command(command);
    if (result.status === 'duplicate') { await queue.flagDuplicate(owner, command); setMessage(c.duplicate); }
    else { await queue.complete(owner, command, result.student); setMessage(result.student.brotherSister ? c.saved : c.legacyRegistrationSaved); }
    await refreshDrafts();
  }
  function choose(row: StudentView, action: typeof mode) { setMessage(''); setMode(action); setForm(row); setHistory(null); }
  async function showHistory(studentId: string, earlier = false) {
    const result = await api.history(campusId, studentId, earlier ? history?.next ?? undefined : undefined);
    setHistoryId(studentId); setHistory(current => earlier && current ? { events: [...current.events, ...result.events], next: result.next } : result);
  }
  async function prepareQr() {
    if (!allowed('generate_qr_stickers') || !selected.length) throw new Error('Unauthorized');
    const result = await api.qrBatch(campusId, selected);
    if (queue) await queue.cacheQr(owner, campusId, result.records);
    setPrintSelection({ owner, campusId, records: result.records, provisional: false }); router.push('/qr');
  }
  const autoLoad=useRef(()=>{});autoLoad.current=()=>{void act(()=>load(),true);};
  useEffect(()=>{if(initialRequested.current||state.status!=='online')return;initialRequested.current=true;autoLoad.current();},[state.status]);
  useEffect(()=>{if(newRequest>0||params.create==='1'){setMessage('');setForm('new');setHistory(null);if(params.create==='1')router.setParams({create:undefined});}},[newRequest,params.create,router]);
  return <>
    <CampusSelector/>
    <ActionFeedback message={message} error={message===c.error||message===c.validation||message===c.duplicate||message===c.chooseBrotherSister} onDismiss={()=>setMessage('')}/>
    {replacement && <ReplacePanel key={replacement.id} student={replacement} api={api} onCancel={() => setReplacement(null)} onDone={async () => {
      if (queue) await queue.invalidateQr(owner, campusId, replacement.id);
      setReplacement(null); setSelected([]); setRows([]); setCursor(null); setMessage(q.replaced);
    }} />}
    {form && <StudentForm key={typeof form === 'string' ? 'new' : `${form.id}:${mode}`} student={form} mode={mode} campusId={campusId}
      queue={queue} api={api} onCancel={() => setForm(null)} onSaved={async text => { setForm(null); setMessage(text); await refreshDrafts();
        if (text === c.saved) { setRows([]); setCursor(null); setQuery(null); } }} />}
    <Card style={{padding:0,backgroundColor:'transparent',shadowOpacity:0,elevation:0}}><View style={{flexDirection:'row',gap:8,alignItems:'center'}}><View style={{flex:1}}><Input hideLabel label={c.search} value={prefix} onChange={setPrefix} disabled={busy} /></View>
      <Button icon="search" iconOnly label={c.searchAction} busy={busy&&loadingStudents} busyLabel={ux.loadingStudents} disabled={busy||!allowed('view_students')} onPress={()=>{void act(()=>load(),true);}}/><View style={{width:56}}><Button icon="filter" iconOnly label={filtersOpen?ux.hideFilters:ux.filters} secondary onPress={()=>setFiltersOpen(value=>!value)}/></View></View>
      {filtersOpen&&<>
      <Body>{c.brotherSister}</Body>
      <FilterChips value={brotherSister} onChange={setBrotherSister} disabled={busy} options={[
        {value:'',label:'All'}, {value:'brother',label:brotherSisterLabels.brother},
        {value:'sister',label:brotherSisterLabels.sister}, {value:'unspecified',label:brotherSisterLabels.unspecified},
      ]}/>
      <Input label={c.gradeFilter} value={grade} onChange={setGrade} disabled={busy} />
      <Button secondary={!active} selected={active} label={c.active} disabled={busy} onPress={() => setActive(true)} />
      <Button secondary={active} selected={!active} label={c.archived} disabled={busy} onPress={() => setActive(false)} />
      </>}

      <FilterChips value={classification} onChange={setClassification} disabled={busy} options={[{value:'',label:c.all},{value:'student_saint',label:studentClassificationLabels.student_saint},{value:'gospel_friend',label:studentClassificationLabels.gospel_friend}]}/>
      <Body muted style={{fontSize:11,lineHeight:16}}>{rows.length} {ux.studentsLoaded}</Body>
    </Card>
    {busy&&loadingStudents&&<Body>{ux.loadingStudents}</Body>}
    {busy&&!loadingStudents&&<Body>{ux.working}</Body>}
    {selected.length>0&&<Card><Body>{`${q.selected}: ${selected.length}/100`}</Body>
      <Button label={q.prepare} disabled={busy || !selected.length || !allowed('generate_qr_stickers')} onPress={() => { void act(prepareQr); }} />
      <Button label={q.clear} secondary disabled={busy} onPress={() => setSelected([])} />
    </Card>}
    {!busy&&!rows.length&&!cursor&&!message&&<Card><Body muted>{design.noStudents}</Body></Card>}
    {rows.map(row => <Card key={row.id} style={{padding:10,gap:8,borderWidth:1}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Pressable accessibilityRole="button" accessibilityLabel={expandedStudent===row.id?ux.hideActions:ux.manageStudent}
        onPress={()=>setExpandedStudent(value=>value===row.id?null:row.id)} style={{flex:1,flexDirection:'row',gap:10,alignItems:'center',minHeight:48}}>
        <InitialsAvatar name={row.fullName}/><View style={{flex:1,gap:2}}><Body heading style={{fontSize:14,lineHeight:19,fontWeight:'700'}}>{row.fullName}</Body><Body muted style={{fontSize:12,lineHeight:17}}>{row.gradeLevel}</Body></View></Pressable>
      {row.active&&allowed('generate_qr_stickers')&&<Pressable accessibilityRole="button" accessibilityLabel={q.choose} accessibilityState={{selected:selected.includes(row.id),disabled:busy||(selected.length>=100&&!selected.includes(row.id))}}
        disabled={busy||(selected.length>=100&&!selected.includes(row.id))} onPress={()=>setSelected(current=>current.includes(row.id)?current.filter(id=>id!==row.id):current.length<100?[...current,row.id]:current)}
        style={{width:48,height:48,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:selected.includes(row.id)?colors.action:colors.mint}}><Icon name="qr" color={selected.includes(row.id)?colors.onAction:colors.onMint} size={26}/></Pressable>}
      </View>
      {expandedStudent===row.id&&<><Badge label={studentClassificationLabels[row.classification]}/><Badge label={brotherSisterLabels[row.brotherSister ?? 'unspecified']}/><Body muted>{state.grant!.campuses.find(item=>item.id===campusId)?.name}</Body>
      {row.contactNumber&&<Body>{row.contactNumber}</Body>}<Body muted>{row.active?c.active:c.archived}</Body>
      {row.active && allowed('replace_qr_token') && <Button label={q.replace} secondary disabled={busy}
        onPress={() => { setReplacement(row); setForm(null); setMessage(''); }} />}
      {row.active && allowed('edit_student') && <Button label={c.edit} secondary disabled={busy} onPress={() => choose(row, 'edit')} />}
      {row.active && allowed('change_student_classification') && <Button label={c.classify} secondary disabled={busy} onPress={() => choose(row, 'classify')} />}
      {row.active && allowed('archive_student') && <Button label={c.archive} secondary disabled={busy} onPress={() => choose(row, 'archive')} />}
      <Button label={c.history} secondary disabled={busy || !allowed('view_students')} onPress={() => { void act(() => showHistory(row.id)); }} />
      </>}
    </Card>)}
    {cursor && <Button label={c.more} busy={busy} disabled={busy || !allowed('view_students')} onPress={() => { void act(() => load(true),true); }} />}
    {history && <Card><Body heading>{c.history}</Body>
      {!history.events.length && <Body>{c.historyEmpty}</Body>}
      {history.events.map(event => <View key={event.id} style={{ gap: 5 }}>
        <Body>{event.kind === 'registered' ? c.registered : c.changed}</Body>
        <Body>{`${event.previousClassification ? `${studentClassificationLabels[event.previousClassification]} → ` : ''}${studentClassificationLabels[event.classification]}`}</Body>
        <Body>{event.reason}</Body><Body muted>{`${c.savedAt}: ${new Date(event.effectiveAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}`}</Body>
      </View>)}
      {history.next && <Button label={c.historyMore} disabled={busy} onPress={() => { void act(() => showHistory(historyId!, true)); }} />}
    </Card>}
    {Platform.OS !== 'web' && <Card><Body heading>{c.pending}</Body>
      <Body muted>{c.pendingHint}</Body>
      {!drafts.length && <Body>{c.noPending}</Body>}
      {drafts.map(draft => <View key={draft.command.operationId} style={{ gap: 10 }}><Body>{draft.command.student.fullName}</Body>
        {draft.command.qrToken ? <Button label={q.local} secondary disabled={busy || !allowed('generate_qr_stickers')} onPress={() => {
          setPrintSelection({ owner, campusId, provisional: true, records: [{ id: draft.command.student.id, fullName: draft.command.student.fullName, qrToken: draft.command.qrToken!, version: 1 }] }); router.push('/qr');
        }} /> : <Body muted>{q.legacy}</Body>}
        {!draft.command.student.brotherSister && <><Body>{c.chooseBrotherSister}</Body>
          <FilterChips value={draftClassification[draft.command.operationId] ?? ''} disabled={busy}
            options={(['brother', 'sister'] as const).map(value => ({ value, label: brotherSisterLabels[value] }))}
            onChange={value => setDraftClassification(current => ({ ...current, [draft.command.operationId]: value }))} />
        </>}
        {draft.status === 'duplicate' && <Body>{c.duplicate}</Body>}
        <Button label={draft.status === 'duplicate' ? c.duplicateSubmit : c.submit} disabled={busy || !allowed('register_student')}
          onPress={() => { void act(() => submit(draft)); }} /></View>)}
    </Card>}
  </>;
}

function StudentForm({ student, mode, campusId, queue, api, onCancel, onSaved }: {
  student: 'new' | StudentView; mode: 'edit' | 'classify' | 'archive'; campusId: string;
  queue: RegistrationQueue | null; api: StudentApi; onCancel: () => void; onSaved: (message: string) => Promise<void>;
}) {
  const { client, state } = useAuth(); const isNew = student === 'new';
  const [name, setName] = useState(isNew ? '' : student.fullName);
  const [grade, setGrade] = useState(isNew ? '' : student.gradeLevel);
  const [contact, setContact] = useState(isNew ? '' : student.contactNumber ?? '');
  const [classification, setClassification] = useState<'' | StudentClassification>(isNew ? '' : student.classification);
  const [brotherSister, setBrotherSister] = useState<BrotherSister | ''>(isNew ? '' : student.brotherSister ?? '');
  const [reason, setReason] = useState(''); const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false); const [duplicate, setDuplicate] = useState(false);
  const [pending, setPending] = useState<StudentCommand | null>(null);
  const permission = isNew ? 'register_student' : mode === 'edit' ? 'edit_student' : mode === 'archive' ? 'archive_student' : 'change_student_classification';
  const saving=useRef(false);
  async function save(acknowledge = false) {
    if(saving.current)return;
    if (isNew && !brotherSister) { setMessage(c.chooseBrotherSister); return; }
    if (!client!.canAccess(permission, campusId)) { setMessage(c.error); return; }
    saving.current=true;setBusy(true); setMessage('');
    try {
      const raw = pending ? { ...pending, ...('acknowledgeDuplicate' in pending ? { acknowledgeDuplicate: acknowledge || pending.acknowledgeDuplicate } : {}) }
        : isNew ? { action: 'register', operationId: Crypto.randomUUID(), campusId, originDeviceId: state.grant!.deviceId,
          qrToken: encodeQrRandomBytes(await Crypto.getRandomBytesAsync(32)),
          observedAt: new Date().toISOString(), acknowledgeDuplicate: acknowledge,
          student: { id: Crypto.randomUUID(), campusId, fullName: name, gradeLevel: grade,
            contactNumber: contact.trim() || undefined, classification, brotherSister } }
          : { action: mode, operationId: Crypto.randomUUID(), campusId, studentId: student.id, expectedVersion: student.version,
            ...(mode === 'edit' ? { details: { fullName: name, gradeLevel: grade, contactNumber: contact.trim() || undefined, ...(brotherSister ? { brotherSister } : {}) }, acknowledgeDuplicate: acknowledge }
              : mode === 'classify' ? { classification, reason } : { reason }) };
      const parsed = studentCommandSchema.safeParse(raw);
      if (!parsed.success) { setMessage(c.validation); return; }
      const command = parsed.data; setPending(command);
      if (isNew && Platform.OS !== 'web') {
        await client!.tick();
        if (!queue || command.action !== 'register' || !client!.canAccess('register_student', campusId)) throw Error('Unavailable');
        const matches = await queue.duplicateNames(state.grant!.userId, campusId, command.student.fullName);
        if (matches.length && !command.acknowledgeDuplicate) { setDuplicate(true); setMessage(c.duplicate); return; }
        await queue.save(state.grant!.userId, command); await onSaved(c.pendingSaved); return;
      }
      const result = await api.command(command);
      if (result.status === 'duplicate') { setDuplicate(true); setMessage(c.duplicate); return; }
      await onSaved(c.saved);
    } catch { setMessage(c.error); } finally { saving.current=false;setBusy(false); }
  }
  return <Card><Body heading>{isNew ? c.add : mode === 'edit' ? c.edit : mode === 'classify' ? c.classify : c.archive}</Body>
    {isNew&&<Body muted>{Platform.OS==='web'?c.web:c.offline}</Body>}
    {(isNew || mode === 'edit') && <>
      <Input label={c.name} value={name} onChange={setName} disabled={busy || !!pending} />
      <Input label={c.grade} value={grade} onChange={setGrade} disabled={busy || !!pending} />
      <Input label={c.contact} value={contact} onChange={setContact} disabled={busy || !!pending} />
      <Body>{c.brotherSister}</Body>
      {!isNew && !brotherSister && <Body muted>{brotherSisterLabels.unspecified}</Body>}
      <FilterChips value={brotherSister} onChange={setBrotherSister} disabled={busy || !!pending}
        options={(['brother', 'sister'] as const).map(value => ({ value, label: brotherSisterLabels[value] }))} />
    </>}
    {(isNew || mode === 'classify') && <><Body>{mode === 'classify' ? c.target : c.classification}</Body>
      <Classifications value={classification} onChange={setClassification} disabled={busy || !!pending} /></>}
    {!isNew && mode !== 'edit' && <Input label={c.reason} value={reason} onChange={setReason} disabled={busy || !!pending} />}
    <ActionFeedback message={message} error={message===c.error||message===c.validation||message===c.duplicate||message===c.chooseBrotherSister} onDismiss={()=>setMessage('')}/>
    {isNew && Platform.OS !== 'web' && <Body muted>{c.duplicateIncomplete}</Body>}
    <Button busy={busy} label={duplicate ? c.separate : isNew ? c.save : mode === 'edit' ? c.saveDetails : mode === 'classify' ? c.confirmClassify : c.confirmArchive}
      disabled={busy || !client!.canAccess(permission, campusId)} onPress={() => { void save(duplicate); }} />
    {pending && <Body muted>{c.retryNote}</Body>}
    <Button label={c.cancel} secondary disabled={busy} onPress={onCancel} />
  </Card>;
}
