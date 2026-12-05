import { assertDevelopmentRuntime } from './development-runtime.mjs';
import {randomUUID} from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

assertDevelopmentRuntime();
const root = fileURLToPath(new URL('../', import.meta.url));
const mode = process.argv[2];
const extra=process.argv.slice(3);
if(extra.length && (mode!=='start'||extra.length!==2||extra[0]!=='--import'))throw new Error('Only start --import <local-export-directory> accepts additional arguments.');
const importDirectory=extra.length?path.resolve(root,extra[1]):null;
if(importDirectory && (!importDirectory.startsWith(path.join(root,'.firebase-emulator-data')+path.sep)||!existsSync(path.join(importDirectory,'firebase-export-metadata.json'))))throw new Error('Import requires an existing export inside .firebase-emulator-data.');
if (!['start', 'test', 'seed', 'export', 'audit', 'migrate-roles'].includes(mode)) throw new Error('Use start, test, seed, export, audit or migrate-roles.');
const portableNode = path.join(root, '.tools/node/node.exe');
const portableJava = path.join(root, '.tools/java/bin');
const node = existsSync(portableNode) ? portableNode : process.execPath;
const version = spawnSync(node, ['--version'], { encoding: 'utf8' });
if (!version.stdout?.startsWith('v22.') || Number(version.stdout.trim().split('.')[1])<23) throw new Error('Functions require the separate Node 22.23+ runtime. Run scripts/setup-firebase-runtime.ps1.');
const nativeCheck=spawnSync(node,['-e',"if(!require('superstatic/lib/utils/patterns').re2Available())process.exit(1)"],{cwd:root,encoding:'utf8'});
if(nativeCheck.status!==0)throw new Error('Firebase native RE2 is missing or has the wrong Node ABI. Run scripts/dev-npm.cmd run rebuild:firebase-native.');
if (['start','test'].includes(mode) && !existsSync(path.join(root, 'apps/web/dist/index.html'))) {
  throw new Error('Hosting needs the Vite build. Run npm.cmd run build:web first.');
}
const env = { ...process.env, GCLOUD_PROJECT: 'demo-campuslife', GOOGLE_CLOUD_PROJECT: 'demo-campuslife',
  FIREBASE_CLI_DISABLE_MOTD: 'true', CI: 'true' };
// An inherited DEBUG setting makes the CLI dump its child environment to logs.
// Normal emulator progress/errors remain visible; don't inherit verbose debug mode.
delete env.DEBUG;
// Windows environment variable names are case-insensitive; avoid duplicate PATH keys.
const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') ?? 'PATH';
env[pathKey] = [path.dirname(node), ...(existsSync(portableJava) ? [portableJava] : []), env[pathKey]]
  .join(path.delimiter);
if(mode==='export'){
  const destination=path.join(root,'.firebase-emulator-data',`exploration-${Date.now()}-${randomUUID().slice(0,8)}`);
  const result=spawnSync(node,[path.join(root,'node_modules/firebase-tools/lib/bin/firebase.js'),'emulators:export',destination,'--project','demo-campuslife'],{cwd:root,env,stdio:'inherit'});process.exit(result.status??1);
}
if (['seed', 'audit', 'migrate-roles'].includes(mode)) {
  // Connect only to already-running local emulators; never start/live fallback.
  env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  const script = {seed: 'seed.ts', audit: 'enhancement-audit.ts', 'migrate-roles': 'migrate-serving-ones.ts'}[mode];
  const result = spawnSync(node, ['--import', 'tsx', path.join('firebase/functions/scripts', script)], { cwd: root, env, stdio: 'inherit' });
  process.exit(result.status ?? 1);
}
for (const [cwd, args] of [
  [path.join(root, 'firebase/functions'), ['scripts/build.mjs']],
]) {
  const result = spawnSync(node, args, { cwd, env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const cli = path.join(root, 'node_modules/firebase-tools/lib/bin/firebase.js');
const args = [cli, mode === 'test' ? 'emulators:exec' : 'emulators:start',
  '--project', 'demo-campuslife', '--only', 'auth,firestore,functions,hosting',
  '--non-interactive'];
if(importDirectory)args.push('--import',importDirectory);
if (mode === 'test') args.push('npm run test:emulator --workspace=@campuslife/functions');
// The test suite resets its own database. Keep its ports and hub locator separate from the phone lab.
let testConfig;
if (mode === 'test') {
  testConfig = path.join(root, '.firebase-test-' + randomUUID() + '.json');
  const config = JSON.parse(readFileSync(path.join(root, 'firebase.json'), 'utf8'));
  config.emulators = {
    auth: {host: '127.0.0.1', port: 19099}, firestore: {host: '127.0.0.1', port: 18080, websocketPort: 19150},
    functions: {host: '127.0.0.1', port: 15001}, hosting: {host: '127.0.0.1', port: 15000},
    hub: {host: '127.0.0.1', port: 14400}, logging: {host: '127.0.0.1', port: 14500},
    ui: {enabled: false}, singleProjectMode: true,
  };
  const temp = path.join(root, '.artifacts', 'firebase-test-temp');
  mkdirSync(temp, {recursive: true});
  Object.assign(env, {TEMP: temp, TMP: temp, TMPDIR: temp});
  writeFileSync(testConfig, JSON.stringify(config), {flag: 'wx'});
  args.splice(1, 0, '--config', testConfig);
}
let result;
try { result = spawnSync(node, args, { cwd: root, env, stdio: 'inherit' }); }
finally { if (testConfig) unlinkSync(testConfig); }
process.exit(result.status ?? 1);
