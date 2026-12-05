import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertEmulatorEnvironment } from '../src/environment';
import { attendancePath, meetingSlotPath } from '../src/paths';

test('backend refuses absent, real-project and non-loopback emulator configuration', () => {
  const valid = { GCLOUD_PROJECT: 'demo-campuslife', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
    FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' };
  assert.doesNotThrow(() => assertEmulatorEnvironment(valid));
  for (const env of [{}, { ...valid, GCLOUD_PROJECT: 'live-campuslife' },
    { ...valid, GOOGLE_CLOUD_PROJECT: 'conflicting-live-project' },
    { ...valid, FIRESTORE_EMULATOR_HOST: undefined }, { ...valid, FIREBASE_AUTH_EMULATOR_HOST: 'firebase.google.com:443' }]) {
    assert.throws(() => assertEmulatorEnvironment(env));
  }
});

test('attendance paths deterministically enforce canonical meeting/student identity', () => {
  const campus = '10000000-0000-4000-8000-000000000001';
  const meeting = '30000000-0000-4000-8000-000000000001';
  const student = '20000000-0000-4000-8000-000000000001';
  assert.equal(attendancePath(campus, meeting, student), `campuses/${campus}/meetings/${meeting}/attendance/${student}`);
  assert.equal(meetingSlotPath(campus, '2026-12-03'), `campuses/${campus}/meeting_slots/2026-12-03`);
  assert.throws(() => attendancePath(campus, '../meeting', student));
  assert.throws(() => meetingSlotPath(campus, '2026-02-30'));
});
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('deployment remains blocked and Hosting denies framing and caching',()=>{
  const root=new URL('../../../',import.meta.url),config=JSON.parse(readFileSync(new URL('firebase.json',root),'utf8'));
  assert.ok(config.hosting.predeploy.includes('node scripts/block-deploy.mjs'));assert.ok(config.functions[0].predeploy.includes('node scripts/block-deploy.mjs'));
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('scripts/block-deploy.mjs',root))],{encoding:'utf8'});assert.notEqual(result.status,0);assert.ok(result.stderr.includes('Cloud deployment is disabled'));
  const headers=Object.fromEntries(config.hosting.headers[0].headers.map((h:{key:string;value:string})=>[h.key,h.value]));assert.equal(headers['X-Frame-Options'],'DENY');assert.equal(headers['Cache-Control'],'no-store');
});
