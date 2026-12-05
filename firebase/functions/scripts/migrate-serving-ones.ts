import { randomUUID } from 'node:crypto';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldPath, getFirestore, type Query } from 'firebase-admin/firestore';
import { SessionClient, memoryCredentialStore } from '@campuslife/auth-client';
import { accountDetailsSchema } from '@campuslife/shared';
import { assertEmulatorEnvironment, demoProjectId } from '../src/environment';

const reason = 'Convert legacy campus role to Serving One';

async function* pages(query: Query) {
  const first = query.orderBy(FieldPath.documentId()).limit(25);
  let page = await first.get();
  while (page.size) {
    yield* page.docs;
    if (page.size < 25) return;
    page = await first.startAfter(page.docs[page.size - 1]).get();
  }
}

export async function migrateServingOnes(client: SessionClient) {
  assertEmulatorEnvironment();
  if (client.state.status !== 'online' || client.state.grant?.role !== 'super_admin') {
    throw Error('An online demo administrator session is required.');
  }
  const app = initializeApp({ projectId: demoProjectId }, 'role-migration');
  let converted = 0, resumed = 0, pending = 0;
  try {
    const db = getFirestore(app);
    // Read inventory locally. Every mutation goes through the regular administrator callable.
    for await (const op of pages(db.collection('admin_operations').where('status', '==', 'pending')
      .select('reason', 'kind', 'action', 'before.role', 'desired.role'))) {
      if (op.get('reason') === reason && op.get('kind') === 'serving_one' && op.get('action') === 'update' &&
        op.get('before.role') === 'campus_leader' && op.get('desired.role') === 'volunteer') {
        await client.authorizedCall('finishAccountCall', { operationId: op.id });
        resumed++;
      }
    }
    for await (const row of pages(db.collection('profiles').where('role', '==', 'campus_leader')
      .select('authorizationVersion', 'administrationStatus'))) {
      const account = accountDetailsSchema.parse(await client.authorizedCall('accountDetailsCall', { uid: row.id }));
      if (account.pendingOperationId) { pending++; continue; }
      if (account.authorizationVersion !== row.get('authorizationVersion')) throw Error('Account changed. Rerun the migration.');
      const identity = await getAuth(app).getUser(row.id);
      if (identity.disabled === account.active) throw Error('Resolve the existing Auth/profile status mismatch before migration.');
      await client.authorizedCall('manageAccountCall', {
        action: 'update', operationId: randomUUID(), uid: row.id, expectedVersion: account.authorizationVersion,
        active: account.active, displayName: account.displayName, campusIds: account.campusIds, role: 'volunteer', reason,
      });
      converted++;
    }
    return { converted, resumed, pending };
  } finally { await deleteApp(app); }
}

if (process.argv[1]?.endsWith('migrate-serving-ones.ts')) {
  assertEmulatorEnvironment();
  const client = new SessionClient({ projectId: demoProjectId, useEmulators: 'true', host: '127.0.0.1',
    authPort: '9099', firestorePort: '8080', functionsPort: '5001', region: 'us-central1' }, memoryCredentialStore(), false);
  try {
    await client.signIn('demo-administrator@example.invalid', 'LocalDemoOnly-2026!');
    const result = await migrateServingOnes(client);
    console.log(JSON.stringify(result));
    if (result.pending) process.exitCode = 1;
  } finally { await client.signOut(); }
}
