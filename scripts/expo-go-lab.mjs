import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {assertDevelopmentRuntime} from './development-runtime.mjs';
import {assertLanHost,openLabGateway,demoMobileEnvironment,labMetroArguments} from './expo-go-lab-support.mjs';
assertDevelopmentRuntime();
const options=process.argv.slice(4);
if(process.argv[2]!=='--host'||!process.argv[3]||options.some(value=>!['--dev-tools','--clear'].includes(value))||new Set(options).size!==options.length)throw new Error('Use npm run dev:mobile:lab -- --host <this-computer-private-IPv4> [--dev-tools] [--clear].');
const development=options.includes('--dev-tools'),clearCache=options.includes('--clear');
const host=assertLanHost(process.argv[3]),root=fileURLToPath(new URL('../',import.meta.url));
const gateway=await openLabGateway(host);
const artifacts=path.join(root,'.artifacts/expo-go-lab');await mkdir(artifacts,{recursive:true});
const loadQr=createRequire(path.join(root,'packages/qr-print/package.json')),qr=loadQr('qrcode-generator')(0,'M');qr.addData(`exp://${host}:8089`);qr.make();const svg=qr.createSvgTag({cellSize:8,margin:32,scalable:true});
await writeFile(path.join(artifacts,'connect.svg'),svg);
await writeFile(path.join(artifacts,'connect.html'),`<!doctype html><meta charset="utf-8"><title>CampusLife Expo Go lab</title><style>body{font:18px system-ui;max-width:680px;margin:40px auto;padding:20px;color:#203a32;background:#f4f7f5}svg{width:340px;max-width:100%;background:white}code{display:block;margin:16px 0}</style><h1>CampusLife - Expo Go lab</h1><p>Same trusted Wi-Fi. Compatible Expo Go SDK 58 required.</p>${svg}<code>exp://${host}:8089</code><p>This opens the development project; it is not a student attendance sticker.</p><p>Phone connection check: <a href="http://${host}:9099/campuslife-lab-health">demo lab health</a>.</p><p>Synthetic data only. Native backup and full physical acceptance remain pending.</p>`);

console.log(development?'Development tools enabled; Fast Refresh needs a working phone WebSocket.':'Phone preview mode: development tools/Fast Refresh disabled. Reload after source changes.');
console.log(`Synthetic Expo Go lab: exp://${host}:8089`);console.log(`Phone connection check: http://${host}:9099/campuslife-lab-health`);console.log('Only Auth/callable routes are proxied. Firestore, hub and admin endpoints remain private.');
const child=spawn(process.execPath,[path.join(root,'node_modules/expo/bin/cli'),...labMetroArguments(development,clearCache)],{cwd:path.join(root,'apps/mobile'),env:demoMobileEnvironment(host),stdio:'inherit'});
let stopping=false;async function stop(code){if(stopping)return;stopping=true;child.kill();await gateway.close();process.exit(code);}
process.on('SIGINT',()=>void stop(0));process.on('SIGTERM',()=>void stop(0));child.on('error',()=>void stop(1));child.on('exit',code=>void stop(code??1));
