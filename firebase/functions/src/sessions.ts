import { randomUUID } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { actorIdSchema, roleSchema, offlineGrantDurationMs, sessionGrantSchema, uuidSchema } from '@campuslife/shared';
import type { Principal } from './authorization';

/** Also checks disabled accounts and refresh-token revocation, not just JWT claims. */
export async function currentIdentity(principal: Principal | undefined) {
  if (!principal || !actorIdSchema.safeParse(principal.uid).success)
    throw new HttpsError('unauthenticated', 'Sign in is required.');
  const user = await getAuth().getUser(principal.uid).catch(() => {
    throw new HttpsError('permission-denied', 'Access is not authorized.');
  });
  const authTime = principal.claims.auth_time;
  if (user.disabled || typeof authTime !== 'number' ||
    authTime * 1000 < Date.parse(user.tokensValidAfterTime ?? '1970-01-01'))
    throw new HttpsError('permission-denied', 'Access is not authorized.');
  return principal;
}

export async function sessionCommand(db: Firestore, principal: Principal | undefined, mode: 'enroll' | 'refresh' | 'revoke', raw: unknown) {
  const actor = await currentIdentity(principal);
  if (typeof raw !== 'object' || raw === null || Object.keys(raw).length !== 0)
    throw new HttpsError('invalid-argument', 'Invalid session request.');
  // Enrollment requires a recent password sign-in, never a custom-token session.
  const firebase = actor.claims.firebase as { sign_in_provider?: unknown } | undefined;
  if (mode === 'enroll' && (firebase?.sign_in_provider !== 'password' ||
    Date.now() / 1000 - Number(actor.claims.auth_time) > 300))
    throw new HttpsError('permission-denied', 'A recent password sign-in is required.');
  const parsedDevice = uuidSchema.safeParse(actor.claims.deviceId);
  if (mode !== 'enroll' && !parsedDevice.success) throw new HttpsError('permission-denied', 'Device authorization is required.');
  const deviceId = mode === 'enroll' ? randomUUID() : parsedDevice.data!;
  const grant = await db.runTransaction(async tx => {
    const profile = (await tx.get(db.doc(`profiles/${actor.uid}`))).data();
    const role = roleSchema.safeParse(profile?.role);
    if (profile?.active !== true || !role.success || profile.role !== actor.claims.role ||
      profile.authorizationVersion !== actor.claims.authorizationVersion)
      throw new HttpsError('permission-denied', 'Access is not authorized.');
    const deviceRef = db.doc(`devices/${deviceId}`);
    if (mode !== 'enroll') {
      const device = (await tx.get(deviceRef)).data();
      if (device?.ownerUid !== actor.uid || device.revokedAt !== null)
        throw new HttpsError('permission-denied', 'Device access is not authorized.');
    }
    if (mode === 'revoke') {
      tx.update(deviceRef, { revokedAt: FieldValue.serverTimestamp() });
      tx.create(db.doc(`security_audit/${randomUUID()}`), { action: 'device_revoked', actorUid: actor.uid, deviceId, recordedAt: FieldValue.serverTimestamp() });
      return null;
    }
    const selection = role.data === 'super_admin'
      ? await tx.get(db.collection('campuses').where('active', '==', true).limit(101))
      : await tx.get(db.collection(`profiles/${actor.uid}/campuses`).where('active', '==', true).limit(101));
    if (selection.size > 100) throw new HttpsError('resource-exhausted', 'Assignment pagination is required.');
    const campuses = [];
    for (const item of selection.docs) {
      const campus = role.data === 'super_admin' ? item : await tx.get(db.doc(`campuses/${item.id}`));
      if (campus.data()?.active === true) campuses.push({ id: campus.id, name: campus.data()?.name });
    }
    const now = Date.now();
    const result = sessionGrantSchema.parse({ userId: actor.uid, deviceId, role: role.data,
      authorizationVersion: profile.authorizationVersion, campuses, issuedAt: now, expiresAt: now + offlineGrantDurationMs });
    tx.set(deviceRef, { ownerUid: actor.uid, revokedAt: null,
      authorizedAt: Timestamp.fromMillis(now), authorizationExpiresAt: Timestamp.fromMillis(result.expiresAt) });
    tx.create(db.doc(`security_audit/${randomUUID()}`), { action: mode === 'enroll' ? 'device_enrolled' : 'session_verified', actorUid: actor.uid, deviceId,
      recordedAt: FieldValue.serverTimestamp() });
    return result;
  });
  if (!grant) return { revoked: true };
  return { grant, ...(mode === 'enroll' ? { customToken: await getAuth().createCustomToken(actor.uid, {
    role: grant.role, authorizationVersion: grant.authorizationVersion, deviceId,
  }) } : {}) };
}
