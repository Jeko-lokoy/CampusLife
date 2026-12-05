import { createHash } from 'node:crypto';
import { FieldPath, FieldValue, type Firestore, type Query } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { canTransitionMeeting, meetingCommandSchema, meetingPageSchema, meetingQuerySchema, meetingResolveSchema, meetingResultSchema, meetingSchema } from '@campuslife/shared';
import { authorize, type Principal } from './authorization';
import { meetingSlotPath } from './paths';

export async function meetingCommand(db: Firestore, principal: Principal | undefined, raw: unknown) {
  const parsed = meetingCommandSchema.safeParse(raw);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid meeting command.');
  const input = parsed.data; const base = `campuses/${input.campusId}`;
  const digest = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  return db.runTransaction(async tx => {
    await authorize(db, tx, principal, input.action === 'create' ? 'create_meeting' : ['edit','reopen'].includes(input.action) ? 'start_meeting' : 'close_meeting', input.campusId);
    if ((await tx.get(db.doc(base))).data()?.active !== true) throw new HttpsError('permission-denied', 'Campus inactive.');
    const origin = input.action === 'create' ? input.originDeviceId : principal!.claims.deviceId;
    const receiptRef = db.doc(`${base}/processed_sync_operations/${input.operationId}`); const receipt = await tx.get(receiptRef);
    if (receipt.exists) {
      const data = receipt.data()!;
      if (data.actorUid !== principal!.uid || data.deviceId !== origin || data.digest !== digest) throw new HttpsError('already-exists', 'Operation identifier is in use.');
      return meetingResultSchema.parse(data.result);
    }
    const id = input.action === 'create' ? input.meeting.id : input.meetingId;
    const ref = db.doc(`${base}/meetings/${id}`);
    let before: ReturnType<typeof meetingSchema.parse> | null = null;
    let result: ReturnType<typeof meetingResultSchema.parse>;
    let mutation = true;
    if (input.action === 'create') {
      if ((await tx.get(db.doc(`devices/${input.originDeviceId}`))).data()?.ownerUid !== principal!.uid)
        throw new HttpsError('permission-denied', 'Setup owner mismatch.');
      const slot = await tx.get(db.doc(meetingSlotPath(input.campusId, input.meeting.meetingDate)));
      const existing = await tx.get(ref);
      if (slot.exists) {
        const canonical = await tx.get(db.doc(`${base}/meetings/${slot.data()!.meetingId}`));
        const meeting = meetingSchema.parse(canonical.data());
        if (meeting.campusId !== input.campusId || meeting.meetingDate !== input.meeting.meetingDate) throw new HttpsError('failed-precondition', 'Reservation mismatch.');
        result = { status: meeting.id === id ? 'existing' : 'conflict', meeting }; mutation = false;
      } else {
        if (existing.exists) throw new HttpsError('already-exists', 'Meeting ID exists without this date reservation.');
        const now = new Date().toISOString();
        result = { status: 'saved', meeting: meetingSchema.parse({ ...input.meeting, status: 'open', createdBy: principal!.uid, version: 1, createdAt: now, updatedAt: now }) };
      }
    } else {
      const existing = await tx.get(ref); if (!existing.exists) throw new HttpsError('not-found', 'Meeting unavailable.');
      before = meetingSchema.parse(existing.data());
      if (before.campusId !== input.campusId || before.version !== input.expectedVersion) throw new HttpsError('aborted', 'Meeting changed. Reload before editing.');
      if (!canTransitionMeeting(before.status, input.action)) throw new HttpsError('failed-precondition', 'Meeting transition unavailable.');
      const slot = await tx.get(db.doc(meetingSlotPath(input.campusId, before.meetingDate)));
      if (slot.data()?.meetingId !== id) throw new HttpsError('failed-precondition', 'Meeting reservation mismatch.');
      const status = input.action === 'close' ? 'closed' : input.action === 'cancel' ? 'cancelled' : input.action === 'reopen' ? 'open' : before.status;
      result = { status: 'saved', meeting: meetingSchema.parse({ ...before, ...(input.action === 'edit' ? { title: input.title } : {}), status,
        version: before.version + 1, updatedAt: new Date().toISOString() }) };
    }
    const metadataRef = db.doc(`${base}/sync_metadata/current`);
    const metadata = mutation ? await tx.get(metadataRef) : null;
    const historyState = input.action==='cancel' ? await tx.get(db.doc(`${base}/history_state/current`)) : null;
    tx.create(receiptRef, { actorUid: principal!.uid, deviceId: origin, digest, result, committedAt: FieldValue.serverTimestamp() });
    tx.create(db.doc(`${base}/audit_logs/${input.operationId}`), { action: mutation ? `meeting_${input.action}` : `meeting_setup_${result.status}`,
      entityId: result.meeting.id, requestedMeetingId: id, actorUid: principal!.uid, deviceId: principal!.claims.deviceId,
      originDeviceId: origin, before, after: result.meeting, reason: 'reason' in input ? input.reason : null,
      observedAt: input.action === 'create' ? input.observedAt : null,
      recordedAt: FieldValue.serverTimestamp(), schemaVersion: 1 });
    if (mutation) {
      if(input.action==='cancel'){
        tx.create(db.doc(`${base}/meeting_history_jobs/${id}`),{after:null,version:result.meeting.version});
        tx.set(db.doc(`${base}/history_state/current`),{pendingMeetingJobs:(historyState?.data()?.pendingMeetingJobs??0)+1});
      }
      tx.set(ref, result.meeting);
      if (input.action === 'create') tx.create(db.doc(meetingSlotPath(input.campusId, result.meeting.meetingDate)), { meetingId: id });
      const sequence = (metadata!.data()?.lastSequence ?? 0) + 1;
      tx.create(db.doc(`${base}/sync_changes/${input.operationId}`), { sequence, entityPath: ref.path, version: result.meeting.version,
        tombstone: result.meeting.status === 'cancelled', committedAt: FieldValue.serverTimestamp(), schemaVersion: 1 });
      tx.set(metadataRef, { lastSequence: sequence, schemaVersion: 1 });
    }
    return result;
  });
}
export async function listMeetings(db: Firestore, principal: Principal | undefined, raw: unknown) {
  const parsed = meetingQuerySchema.safeParse(raw); if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid meeting query.');
  const input = parsed.data;
  return db.runTransaction(async tx => {
    await authorize(db, tx, principal, 'view_meeting_records', input.campusId);
    if ((await tx.get(db.doc(`campuses/${input.campusId}`))).data()?.active !== true) throw new HttpsError('permission-denied', 'Campus inactive.');
    let query: Query = db.collection(`campuses/${input.campusId}/meetings`);
    if (input.status) query = query.where('status','==',input.status);
    if (input.from) query = query.where('meetingDate','>=',input.from);
    if (input.to) query = query.where('meetingDate','<=',input.to);
    query = query.orderBy('meetingDate','desc').orderBy(FieldPath.documentId(),'desc');
    if (input.before) query = query.startAfter(input.before.date,input.before.id);
    const page = await tx.get(query.limit(input.limit+1)); const rows = page.docs.slice(0,input.limit); const last = rows.at(-1);
    return meetingPageSchema.parse({ meetings: rows.map(row => meetingSchema.parse(row.data())), next: page.size>input.limit&&last ? {date:last.data().meetingDate,id:last.id}:null });
  });
}
export async function resolveMeeting(db: Firestore, principal: Principal | undefined, raw: unknown) {
  const parsed = meetingResolveSchema.safeParse(raw); if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid meeting date.');
  const input = parsed.data;
  return db.runTransaction(async tx => {
    await authorize(db, tx, principal, 'view_meeting_records', input.campusId);
    if ((await tx.get(db.doc(`campuses/${input.campusId}`))).data()?.active !== true) throw new HttpsError('permission-denied', 'Campus inactive.');
    const slot = await tx.get(db.doc(meetingSlotPath(input.campusId,input.date)));
    if (!slot.exists) return { meeting: null };
    const meeting = meetingSchema.parse((await tx.get(db.doc(`campuses/${input.campusId}/meetings/${slot.data()!.meetingId}`))).data());
    if (meeting.campusId !== input.campusId || meeting.meetingDate !== input.date) throw new HttpsError('failed-precondition', 'Reservation mismatch.');
    return { meeting };
  });
}
