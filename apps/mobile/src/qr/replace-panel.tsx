'use client';

import { useState } from 'react';
import { TextInput } from 'react-native';
import * as Crypto from 'expo-crypto';
import { qrPrintCopy as c, replaceQrSchema, studentCopy, type ReplaceQrCommand, type StudentView } from '@campuslife/shared';
import type { StudentApi } from '@campuslife/student-client';
import { useAuth } from '../auth/auth-provider';
import { useAppTheme } from '../theme/theme-provider';
import { ActionFeedback } from '../components/action-feedback';
import { Body, Button, Card } from '../components/ui';

export function ReplacePanel({ student, api, onDone, onCancel }: {
  student: StudentView; api: StudentApi; onDone: () => Promise<void>; onCancel: () => void;
}) {
  const { client } = useAuth(); const { colors } = useAppTheme();
  const [reason, setReason] = useState(''); const [pending, setPending] = useState<ReplaceQrCommand | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(false);
  async function submit() {
    if (!client?.canAccess('replace_qr_token', student.campusId)) return;
    setBusy(true); setError(false);
    try {
      const command = pending ?? replaceQrSchema.parse({ operationId: Crypto.randomUUID(), campusId: student.campusId,
        studentId: student.id, expectedVersion: student.version, reason });
      setPending(command); await api.replaceQr(command); await onDone();
    } catch { setError(true); } finally { setBusy(false); }
  }
  return <Card><Body heading>{c.replace}</Body><Body>{student.fullName}</Body><Body>{c.replaceNote}</Body>
    <Body>{c.reason}</Body><TextInput accessibilityLabel={c.reason} value={reason} onChangeText={setReason} editable={!busy && !pending}
      style={{ minHeight: 52, padding: 12, color: colors.text, borderWidth: 1, borderColor: colors.border, borderRadius: 10 }} />
    <ActionFeedback message={error?c.error:''} error onDismiss={()=>setError(false)}/>
    <Button label={c.replaceConfirm} disabled={busy || !reason.trim() || !client?.canAccess('replace_qr_token', student.campusId)} onPress={() => { void submit(); }} />
    <Button label={studentCopy.cancel} secondary disabled={busy} onPress={onCancel} />
    {!!pending && <Body muted>{studentCopy.retryNote}</Body>}
  </Card>;
}
