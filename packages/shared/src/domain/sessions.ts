import { z } from 'zod';
import { actorIdSchema, roleSchema, uuidSchema } from '../validation/schemas';

// Conservative initial policy, below the proposed seven-day maximum.
export const offlineGrantDurationMs = 24 * 60 * 60 * 1000;
export const sessionGrantSchema = z.strictObject({
  userId: actorIdSchema, deviceId: uuidSchema, role: roleSchema,
  authorizationVersion: z.number().int().positive(),
  campuses: z.array(z.strictObject({ id: uuidSchema, name: z.string().min(1).max(200) })).max(100),
  issuedAt: z.number().int().nonnegative(), expiresAt: z.number().int().positive(),
}).refine(g => g.expiresAt > g.issuedAt && g.expiresAt - g.issuedAt <= offlineGrantDurationMs);
export type SessionGrant = z.infer<typeof sessionGrantSchema>;

/** Only evaluate server evidence read from trusted credential storage. Never an ID token. */
export function offlineGrantValid(raw: unknown, now: number, lastObservedAt: number): boolean {
  const grant = sessionGrantSchema.safeParse(raw);
  return grant.success && Number.isFinite(now) && Number.isFinite(lastObservedAt) &&
    now >= lastObservedAt && now >= grant.data.issuedAt && now < grant.data.expiresAt;
}

export const authCopy = {
  title: 'Serving One Account', email: 'Email', password: 'Password', signIn: 'Sign in',
  signOut: 'Sign out on this device', refresh: 'Verify access online',
  intro: 'Serving ones sign in with an assigned account. Students do not have accounts.',
  configuration: 'Local emulators are not configured. Sign-in is unavailable.',
  failure: 'Access could not be verified. Check your connection and account, then try again.',
  storageFailure: 'Secure session storage is unavailable. Sign in again after resolving device storage.',
  signedOut: 'Signed out', online: 'Verified online', offline: 'Limited offline access',
  locked: 'Online verification required', loading: 'Checking session…',
  noCampus: 'No active campus assignments', campus: 'Selected campus',
  unavailable: 'Your account is not authorized for new work. Existing unsynchronized records are preserved.',
  offlineNote: 'Offline access expires within 24 hours of server verification. It cannot detect remote revocation until reconnection.',
  browserNote: 'Browser sessions stay in memory and require online verification after reload.',
  logoutNote: 'Sign-out removes credentials only. It does not delete attendance or pending work. Offline sign-out cannot immediately revoke a server session.',
  role: { super_admin: 'Administrator', volunteer: 'Serving One' },
} as const;
