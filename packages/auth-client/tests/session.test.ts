import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offlineGrantDurationMs, offlineGrantValid } from '@campuslife/shared';
import { SessionClient, SessionError, emulatorConfig, memoryCredentialStore, chunkedCredentialStore } from '../src/index';

const config = { projectId: 'demo-campuslife', useEmulators: 'true', host: '127.0.0.1', authPort: '9099', firestorePort: '8080', functionsPort: '5001', region: 'us-central1' };
const issuedAt = 1800000000000;
const grant = { userId: 'test-serving-one', deviceId: '40000000-0000-4000-8000-000000000010', role: 'volunteer', authorizationVersion: 1,
  campuses: [{ id: '10000000-0000-4000-8000-000000000001', name: 'Synthetic Campus' }], issuedAt, expiresAt: issuedAt + offlineGrantDurationMs };
function fixture(allowOffline = true) {
  let currentGrant = grant;
  const choices = new Map<string, string>();
  let time = issuedAt;
  let mode: 'success' | 'network' | 'denied' = 'success';
  let denyCommand = false;
  let refreshWait:Promise<void>|null=null;
  const store = memoryCredentialStore();
  const requests: string[] = [];
  const transport: typeof fetch = async input => {
    const url = String(input); requests.push(url);
    if(url.includes('/securetoken')&&refreshWait)await refreshWait;
    if (mode === 'network') throw new TypeError('Disconnected');
    if (mode === 'denied') return new Response('{}', { status: 403 });
    if (denyCommand && url.includes('studentCommandCall')) return new Response('{}', { status: 403 });
    const data = url.includes('signInWith') ? { idToken: 'synthetic-id', refreshToken: 'synthetic-refresh' }
      : url.includes('/enrollSession') ? { result: { grant: currentGrant, customToken: 'synthetic-custom' } }
      : url.includes('/refreshSession') ? { result: { grant: currentGrant } }
      : url.includes('/revokeSession') ? { result: { revoked: true } }
      : { id_token: 'synthetic-id', refresh_token: 'synthetic-refresh', user_id: currentGrant.userId };
    return Response.json(data);
  };
  const create = () => new SessionClient(config, store, allowOffline, transport, () => time, {
    read: async uid => choices.get(uid) ?? null,
    write: async (uid, campus) => { choices.set(uid, campus); },
  });
  return { create, store, requests, setGrant: (next: typeof grant) => { currentGrant = next; }, setTime: (next: number) => { time = next; }, setMode: (next: typeof mode) => { mode = next; }, denyCommand: () => { denyCommand = true; },
    holdRefresh:()=>{let release!:()=>void;refreshWait=new Promise<void>(resolve=>{release=resolve;});return release;} };
}

test('campus choice survives offline restart, is revalidated and stays scoped to its account', async () => {
  const f = fixture();
  const second = { id: '10000000-0000-4000-8000-000000000002', name: 'Second campus' };
  const both = { ...grant, campuses: [...grant.campuses, second] };
  f.setGrant(both);
  const client = f.create();
  await client.signIn('synthetic@example.invalid', 'test');
  await client.selectCampus(second.id);
  f.setMode('network');
  const restored = f.create();
  await restored.restore();
  assert.equal(restored.state.selectedCampusId, second.id);
  f.setMode('success');
  f.setGrant(grant);
  await restored.verify();
  assert.equal(restored.state.selectedCampusId, grant.campuses[0].id);
  assert.throws(() => restored.selectCampus(second.id), SessionError);
  f.setGrant({ ...grant, campuses: [] });
  await restored.verify();
  assert.equal(restored.state.selectedCampusId, undefined);
  await restored.signOut();
  f.setGrant({ ...both, userId: 'another-serving-one' });
  await restored.signIn('other@example.invalid', 'test');
  assert.equal(restored.state.selectedCampusId, grant.campuses[0].id);
});

test('configuration fails closed for missing endpoints, live projects and public hosts', () => {
  assert.deepEqual(emulatorConfig(config), config);
  for (const change of [{ projectId: 'live-project' }, { useEmulators: 'false' }, { host: 'firebase.google.com' }, { authPort: '' }, { firestorePort: undefined }, { functionsPort: '65536' }]) {
    assert.throws(() => emulatorConfig({ ...config, ...change }));
  }
});
test('transport retains the browser global receiver rather than the session client', async () => {
  const transport: typeof fetch = async function(this: unknown) {
    assert.equal(this, globalThis);
    return new Response('{}', { status: 403 });
  };
  const client = new SessionClient(config, memoryCredentialStore(), false, transport);
  await assert.rejects(client.signIn('test@example.invalid', 'test'), error => error instanceof SessionError && error.kind === 'denied');
});
test('offline policy rejects expiry, future issue time, rollback and oversized grants', () => {
  assert.equal(offlineGrantValid(grant, issuedAt + 1, issuedAt), true);
  assert.equal(offlineGrantValid(grant, grant.expiresAt, issuedAt), false);
  assert.equal(offlineGrantValid(grant, issuedAt - 1, issuedAt), false);
  assert.equal(offlineGrantValid(grant, issuedAt + 100, issuedAt + 101), false);
  assert.equal(offlineGrantValid({ ...grant, expiresAt: grant.expiresAt + 1 }, issuedAt, issuedAt), false);
});
test('real transport sequence exchanges password bootstrap for a device token; stores no password or ID token', async () => {
  const f = fixture(); const client = f.create();
  await client.signIn('test@example.invalid', 'NeverPersistThis!');
  assert.equal(client.state.status, 'online');
  assert.equal(client.state.selectedCampusId, grant.campuses[0].id);
  assert.equal(client.canAccess('record_attendance', grant.campuses[0].id), true);
  assert.equal(client.canAccess('correct_attendance', grant.campuses[0].id), false);
  assert.equal(client.canAccess('manage_serving_ones'), false);
  assert.equal(client.canAccess('record_attendance', '10000000-0000-4000-8000-000000000002'), false);
  assert.throws(() => client.selectCampus('another-campus'));
  const saved = await f.store.read();
  assert.ok(saved?.includes('synthetic-refresh'));
  assert.ok(!saved?.includes('NeverPersistThis') && !saved?.includes('synthetic-id'));
  assert.ok(f.requests.every(url => url.startsWith('http://127.0.0.1:')));
});
test('native restart supports bounded offline grant and retains the credential record for online recovery at expiry', async () => {
  const f = fixture(); await f.create().signIn('test@example.invalid', 'test');
  f.setMode('network'); f.setTime(issuedAt + 1000);
  const restored = f.create(); await restored.restore();
  assert.equal(restored.state.status, 'offline');
  f.setTime(grant.expiresAt);
  assert.equal(restored.canAccess('record_attendance', grant.campuses[0].id), false);
  assert.equal(restored.canDisplayStudentCache(grant.campuses[0].id), false);
  await restored.tick();
  assert.equal(restored.state.status, 'locked');
  assert.ok(await f.store.read()); // No SQLite/outbox exists in this milestone.
});
test('clock rollback across restarts fails closed', async () => {
  const f = fixture(); const first = f.create(); await first.signIn('test@example.invalid', 'test');
  f.setTime(issuedAt + 10000); await first.tick();
  f.setMode('network'); f.setTime(issuedAt + 9999);
  const next = f.create(); await assert.rejects(next.restore()); assert.equal(next.state.status, 'locked');
});
test('native capture keeps its bounded grant during a pending network refresh, but expiry and known denial stop it',async()=>{
  const f=fixture();const client=f.create();await client.signIn('test@example.invalid','test');
  const release=f.holdRefresh();const verification=client.verify();assert.equal(client.state.status,'loading');
  assert.equal(client.canAccess('record_attendance',grant.campuses[0].id),false);
  assert.equal(client.canRecordOfflineAttendance(grant.campuses[0].id),true);
  assert.equal(client.canRecordOfflineAttendance('10000000-0000-4000-8000-000000000002'),false);
  f.setTime(grant.expiresAt);assert.equal(client.canRecordOfflineAttendance(grant.campuses[0].id),false);
  f.setMode('denied');release();await assert.rejects(verification);assert.equal(client.canRecordOfflineAttendance(grant.campuses[0].id),false);
  const web=fixture(false);const browser=web.create();await browser.signIn('test@example.invalid','test');assert.equal(browser.canRecordOfflineAttendance(grant.campuses[0].id),false);
});
test('known server denial clears the old offline entitlement across restarts', async () => {
  const f = fixture(); const client = f.create(); await client.signIn('test@example.invalid', 'test');
  f.setMode('denied'); await assert.rejects(client.verify());
  assert.equal(client.state.status, 'locked'); assert.equal(await f.store.read(), null);
  f.setMode('network'); const next = f.create(); await next.restore(); assert.equal(next.state.status, 'signedOut');
});
test('a command authorization denial after successful refresh also invalidates the cached offline grant', async () => {
  const f = fixture(); const client = f.create(); await client.signIn('test@example.invalid', 'test');
  f.denyCommand(); await assert.rejects(client.authorizedCall('studentCommandCall', {}));
  assert.equal(client.state.status, 'locked'); assert.equal(await f.store.read(), null);
});
test('web cannot fall back to offline authorization', async () => {
  const f = fixture(false); const client = f.create(); await client.signIn('test@example.invalid', 'test');
  f.setMode('network'); await assert.rejects(client.verify()); assert.equal(client.state.status, 'locked');
});
test('offline sign-out clears credentials despite failed remote revocation', async () => {
  const f = fixture(); const client = f.create(); await client.signIn('test@example.invalid', 'test');
  f.setMode('network'); await client.signOut(); assert.equal(client.state.status, 'signedOut'); assert.equal(await f.store.read(), null);
});
test('corrupted or inaccessible secure storage never grants access', async () => {
  const f = fixture(); await f.store.write('bad-json'); const client = f.create();
  await assert.rejects(client.restore(), SessionError); assert.equal(client.state.status, 'locked');
});
test('secure commit failure locks the session without presenting online authorization', async () => {
  const f = fixture();
  f.store.write = async () => { throw Error('Native storage unavailable'); };
  const client = f.create();
  await assert.rejects(client.signIn('test@example.invalid', 'test'), error => error instanceof SessionError && error.kind === 'storage');
  assert.equal(client.state.status, 'locked');
  assert.equal(client.canAccess('record_attendance', grant.campuses[0].id), false);
});
test('chunked secure writes commit atomically and sign-out tombstone survives partial cleanup', async () => {
  const data = new Map<string, string>(); let fail = '';
  const store = chunkedCredentialStore({ get: async k => data.get(k) ?? null,
    set: async (k, v) => { if (k === fail) throw Error('Storage failure'); data.set(k, v); },
    remove: async k => { if (k === fail) throw Error('Storage failure'); data.delete(k); } });
  const original = '聖😀'.repeat(1000); await store.write(original); assert.equal(await store.read(), original);
  for (const [key, value] of data) if (key !== 'campuslife.session.pointer') assert.ok(Buffer.byteLength(value, 'utf8') <= 1600);
  fail = 'campuslife.session.b.1'; await assert.rejects(store.write('new'.repeat(400))); assert.equal(await store.read(), original);
  fail = ''; await store.write('committed'); assert.equal(await store.read(), 'committed');
  fail = 'campuslife.session.a.0'; await assert.rejects(store.clear()); assert.equal(await store.read(), null);
});
test('web keeps a valid workspace mounted only during refresh and clears it on denial or expiry',async()=>{const f=fixture(false),client=f.create();assert.equal(client.canDisplayWebWorkspace(),false);await client.signIn('test@example.invalid','test');assert.equal(client.canDisplayWebWorkspace(),true);const release=f.holdRefresh(),verification=client.verify();assert.equal(client.state.status,'loading');assert.equal(client.canDisplayWebWorkspace(),true);f.setTime(grant.expiresAt);assert.equal(client.canDisplayWebWorkspace(),false);f.setMode('denied');release();await assert.rejects(verification);assert.equal(client.canDisplayWebWorkspace(),false);});
