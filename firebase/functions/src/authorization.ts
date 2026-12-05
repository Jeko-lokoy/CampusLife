import { actorIdSchema, canPerform, type Permission } from '@campuslife/shared';
import type { Transaction, Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';

export interface Principal { uid: string; claims: Record<string, unknown> }
const deviceClaimSchema = z.uuid();

/** Reads inside the mutation transaction so concurrent revocation forces a retry. */
export async function authorize(db: Firestore, tx: Transaction, principal: Principal | undefined,
  permission: Permission, campusId?: string): Promise<void> {
  if (!principal) throw new HttpsError('unauthenticated', 'Sign in is required.');
  if (!actorIdSchema.safeParse(principal.uid).success) throw new HttpsError('permission-denied', 'Invalid identity.');
  const deviceId = deviceClaimSchema.safeParse(principal.claims.deviceId);
  if (!deviceId.success) throw new HttpsError('permission-denied', 'Device authorization is required.');
  const profileRef = db.doc(`profiles/${principal.uid}`);
  const deviceRef = db.doc(`devices/${deviceId.data}`);
  const [profile, device] = await tx.getAll(profileRef, deviceRef);
  const data = profile.data();
  const deviceData = device.data();
  let assigned = false;
  if (campusId) assigned = (await tx.get(db.doc(`profiles/${principal.uid}/campuses/${campusId}`))).data()?.active === true;
  const context = {
    userId: principal.uid, role: data?.role, claimRole: principal.claims.role,
    authorizationVersion: data?.authorizationVersion, claimVersion: principal.claims.authorizationVersion,
    active: data?.active === true,
    deviceAuthorized: deviceData?.ownerUid === principal.uid && deviceData?.revokedAt === null &&
      deviceData?.authorizationExpiresAt instanceof Timestamp && deviceData.authorizationExpiresAt.toMillis() > Date.now(),
    campusIds: assigned && campusId ? [campusId] : [],
  };
  if (!canPerform(context, permission, campusId)) throw new HttpsError('permission-denied', 'Access is not authorized.');
}
