import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {assertDevelopmentRuntime} from '../development-runtime.mjs';
const require=createRequire(import.meta.url);
test('supported development Node 24 patch versions are accepted',()=>{for(const version of ['24.15.0','24.23.0','24.99.1'])assert.doesNotThrow(()=>assertDevelopmentRuntime(version));});
test('older and unsupported major runtimes fail with actionable setup guidance',()=>{for(const version of ['24.11.1','24.14.9','22.23.5','25.0.0','26.0.0','invalid'])assert.throws(()=>assertDevelopmentRuntime(version),/dev-npm.cmd/u);});
const root=fileURLToPath(new URL('../../',import.meta.url)),firebaseNode=path.join(root,'.tools/node/node.exe');
function firebaseCheck(code){const result=spawnSync(firebaseNode,['-e',code],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr||result.error?.message);}
test('native patched RE2 is actually loaded by Node 22 Hosting instead of its JS fallback',()=>{assertDevelopmentRuntime();assert.equal(require('re2/package.json').version,'1.27.2');firebaseCheck("require('node:assert/strict').match(process.version,/^v22\\./);require('node:assert/strict').equal(require('superstatic/lib/utils/patterns').re2Available(),true)");});
test('Firebase native RE2 handles Unicode, empty global matches and invalid patterns',()=>{firebaseCheck("const a=require('node:assert/strict'),R=require('re2');a.equal(new R('caf\\u00e9','u').test('un caf\\u00e9'),true);a.equal('aaa'.match(new R('(?:)','g')).length,4);a.throws(()=>new R('['));");});
