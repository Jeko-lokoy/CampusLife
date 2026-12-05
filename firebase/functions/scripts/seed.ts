import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { campusSchema, type Role } from '@campuslife/shared';
import { assertEmulatorEnvironment, demoProjectId } from '../src/environment';

export const demoCampuses = [
  { id: '10000000-0000-4000-8000-000000000001', code: 'KNHS', name: 'Katipunan National High School' },
  { id: '10000000-0000-4000-8000-000000000002', code: 'SNHS', name: 'Sinonoc National High School' },
] as const;
export const demoAccounts: ReadonlyArray<{ uid: string; role: Role; campusId: string; deviceId: string }> = [
  { uid: 'demo-administrator', role: 'super_admin', campusId: demoCampuses[0].id, deviceId: '40000000-0000-4000-8000-000000000001' },
  { uid: 'demo-campus-serving-one', role: 'volunteer', campusId: demoCampuses[0].id, deviceId: '40000000-0000-4000-8000-000000000002' },
  { uid: 'demo-serving-one', role: 'volunteer', campusId: demoCampuses[0].id, deviceId: '40000000-0000-4000-8000-000000000003' },
  { uid: 'demo-other-campus', role: 'volunteer', campusId: demoCampuses[1].id, deviceId: '40000000-0000-4000-8000-000000000004' },
];

export async function seedDemo() {
  assertEmulatorEnvironment();
  const app = initializeApp({ projectId: demoProjectId }, `seed-${Date.now()}`);
  const db = getFirestore(app);
  const auth = getAuth(app);
  try {
    const now = new Date().toISOString();
    // Create-only canonical seeds: rerunning does not overwrite edited campus data.
    for (const campus of demoCampuses) {
      await db.runTransaction(async (tx) => {
        const ref = db.doc(`campuses/${campus.id}`);
        const codeRef = db.doc(`campus_codes/${campus.code}`);
        const [existing, code] = await tx.getAll(ref, codeRef);
        if (code.exists && code.data()?.campusId !== campus.id) throw new Error('Seed code conflict.');
        if (!existing.exists) tx.create(ref, campusSchema.parse({ ...campus, active: true, version: 1, createdAt: now, updatedAt: now }));
        if (!code.exists) tx.create(codeRef, { campusId: campus.id });
      });
    }
    for (const account of demoAccounts) {
      // Demo-only accounts; actual app sessions enroll distinct devices through Functions.
      try { await auth.getUser(account.uid); }
      catch (error) {
        if (!(error instanceof Error) || !('code' in error) || error.code !== 'auth/user-not-found') throw error;
        await auth.createUser({ uid: account.uid, email: `${account.uid}@example.invalid`, password: 'LocalDemoOnly-2026!' });
      }
      await auth.setCustomUserClaims(account.uid, { role: account.role, authorizationVersion: 1 });
      const batch = db.batch();
      batch.set(db.doc(`profiles/${account.uid}`), { displayName: account.uid, role: account.role, active: true, authorizationVersion: 1 });
      batch.set(db.doc(`profiles/${account.uid}/campuses/${account.campusId}`), { active: true });
      batch.set(db.doc(`devices/${account.deviceId}`), { ownerUid: account.uid, revokedAt: null,
        authorizedAt: Timestamp.now(), authorizationExpiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000) });
      await batch.commit();
    }
    console.log('Seeded local KNHS/SNHS and four synthetic serving-one accounts. No students.');
  } finally { await deleteApp(app); }
}

if (process.argv[1]?.endsWith('seed.ts')) await seedDemo();
