import { createHash } from 'node:crypto';
import { campusSchema, uuidSchema } from '@campuslife/shared';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { authorize, type Principal } from './authorization';

export const createCampusInputSchema = z.strictObject({
  operationId: uuidSchema, campusId: uuidSchema,
  code: campusSchema.shape.code, name: campusSchema.shape.name,
});
const campusContextInputSchema = z.strictObject({ campusId: uuidSchema });

export async function getCampusContext(db: Firestore, principal: Principal | undefined, raw: unknown) {
  const input = campusContextInputSchema.safeParse(raw);
  if (!input.success) throw new HttpsError('invalid-argument', 'Invalid campus request.');
  return db.runTransaction(async (tx) => {
    await authorize(db, tx, principal, 'view_students', input.data.campusId);
    const campus = await tx.get(db.doc(`campuses/${input.data.campusId}`));
    if (!campus.exists) throw new HttpsError('not-found', 'Campus not found.');
    if (campus.data()?.active !== true) throw new HttpsError('permission-denied', 'Campus inactive.');
    return campusSchema.parse(campus.data());
  });
}

/** Foundational administrative mutation; not student/meeting/attendance upload. */
export async function createCampus(db: Firestore, principal: Principal | undefined, raw: unknown) {
  if (!principal) throw new HttpsError('unauthenticated', 'Sign in is required.');
  const parsed = createCampusInputSchema.safeParse(raw);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid campus command.');
  const input = parsed.data;
  const digest = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const base = `campuses/${input.campusId}`;
  const receiptRef = db.doc(`${base}/processed_sync_operations/${input.operationId}`);
  const campusRef = db.doc(base);
  const codeRef = db.doc(`campus_codes/${input.code}`);
  return db.runTransaction(async (tx) => {
    await authorize(db, tx, principal, 'manage_campuses');
    const [receipt, campus, code] = await tx.getAll(receiptRef, campusRef, codeRef);
    if (receipt.exists) {
      const data = receipt.data();
      if (!data || data.actorUid !== principal.uid || data.deviceId !== principal.claims.deviceId || data.digest !== digest) {
        throw new HttpsError('already-exists', 'Operation identifier has already been used.');
      }
      return campusSchema.parse(data.result);
    }
    if (campus.exists || code.exists) throw new HttpsError('already-exists', 'Campus ID or code already exists.');
    const now = new Date().toISOString();
    const result = campusSchema.parse({ id: input.campusId, code: input.code, name: input.name,
      active: true, version: 1, createdAt: now, updatedAt: now });
    tx.create(campusRef, result);
    tx.create(codeRef, { campusId: input.campusId });
    tx.create(receiptRef, { actorUid: principal.uid, deviceId: principal.claims.deviceId,
      digest, result, committedAt: FieldValue.serverTimestamp() });
    tx.create(db.doc(`${base}/audit_logs/${input.operationId}`), {
      actorUid: principal.uid, deviceId: principal.claims.deviceId,
      entityId: input.campusId, action: 'campus_created', before: null, after: result,
      recordedAt: FieldValue.serverTimestamp(), schemaVersion: 1,
    });
    tx.create(db.doc(`${base}/sync_changes/${input.operationId}`), {
      sequence: 1, entityPath: base, version: 1, tombstone: false,
      committedAt: FieldValue.serverTimestamp(), schemaVersion: 1,
    });
    tx.create(db.doc(`${base}/sync_metadata/current`), { lastSequence: 1, schemaVersion: 1 });
    return result;
  });
}
