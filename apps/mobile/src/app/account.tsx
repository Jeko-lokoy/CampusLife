'use client';

import { useState } from 'react';
import { Platform, TextInput } from 'react-native';
import { authCopy as c } from '@campuslife/shared';
import { ActionFeedback } from '../components/action-feedback';
import { Screen } from '../components/screen';
import { Body, Button, Card } from '../components/ui';
import { useAppTheme } from '../theme/theme-provider';
import { useAuth } from '../auth/auth-provider';

export default function AccountScreen() {
  const { client, state } = useAuth();
  const { colors } = useAppTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function act(task: () => Promise<void>) {
    setBusy(true); setError(false);
    try { await task(); } catch { setError(true); } finally { setPassword(''); setBusy(false); }
  }
  const usable = state.status === 'online' || state.status === 'offline';
  return <Screen title={c.title} description={c.intro} back>
    <Card>
      <Body heading>{c[state.status]}</Body>
      {!client && <Body>{c.configuration}</Body>}
      <ActionFeedback message={error?c.failure:''} error onDismiss={()=>setError(false)}/>
      {usable && state.grant ? <>
        <Body>{c.role[state.grant.role]}</Body>
        <Body muted>{c.campus}</Body>
        {state.grant.campuses.length === 0 && <Body>{c.noCampus}</Body>}
        {state.grant.campuses.map(campus => <Button key={campus.id}
          label={`${state.selectedCampusId === campus.id ? '✓ ' : ''}${campus.name}`}
          secondary={state.selectedCampusId !== campus.id} onPress={() => client?.selectCampus(campus.id)} />)}
        <Body muted>{`Access expires: ${new Date(state.grant.expiresAt).toLocaleString()}`}</Body>
        <Button label={c.refresh} disabled={busy} onPress={() => { void act(() => client!.verify()); }} />
      </> : <>
        {state.status === 'locked' && <Body>{c.unavailable}</Body>}
        <Body>{c.email}</Body>
        <TextInput accessibilityLabel={c.email} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          autoComplete="email" value={email} onChangeText={setEmail} editable={!busy}
          style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, minHeight: 52, color: colors.text }} />
        <Body>{c.password}</Body>
        <TextInput accessibilityLabel={c.password} secureTextEntry autoCapitalize="none" autoCorrect={false}
          autoComplete="current-password" value={password} onChangeText={setPassword} editable={!busy}
          style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, minHeight: 52, color: colors.text }} />
        <Button label={c.signIn} disabled={!client || busy || state.status === 'loading' || !email.trim() || !password}
          onPress={() => { void act(() => client!.signIn(email, password)); }} />
      </>}
      {client && state.status !== 'signedOut' && <Button label={c.signOut} secondary disabled={busy || state.status === 'loading'}
        onPress={() => { void act(() => client.signOut()); }} />}
    </Card>
    <Body muted>{Platform.OS === 'web' ? c.browserNote : c.offlineNote}</Body>
    <Body muted>{c.logoutNote}</Body>
  </Screen>;
}
