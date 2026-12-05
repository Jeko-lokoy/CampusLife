import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
if(process.platform!=='win32'||process.arch!=='x64')throw new Error('This portable setup supports Windows x64. Install supported Node 24 on other platforms.');
const root=fileURLToPath(new URL('../',import.meta.url)),version='24.23.0',name=`node-v${version}-win-x64`,directory=path.join(root,'.tools'),target=path.join(directory,name),node=path.join(target,'node.exe');
let installed=false;try{await access(node);await access(path.join(target,'node_modules/npm/package.json'));installed=true;}catch{/* Install below. */}
if(!installed){
  await mkdir(directory,{recursive:true});const base=`https://nodejs.org/dist/v${version}/`;
  const quote=value=>"'"+value.replaceAll("'","''")+"'";
  const download=(url,destination)=>{const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`$ErrorActionPreference='Stop'; Invoke-WebRequest -UseBasicParsing ${quote(url)} -OutFile ${quote(destination)}`],{stdio:'inherit'});if(result.status!==0)throw new Error('Official runtime download failed.');};
  const sumsFile=path.join(directory,name+'-SHASUMS256.txt');download(base+'SHASUMS256.txt',sumsFile);
  const entry=(await readFile(sumsFile,'utf8')).split('\n').map(line=>line.trim().split(/\s+/u)).find(parts=>parts[1]===name+'.zip');if(!entry)throw new Error('Official checksum entry missing.');
  const zip=path.join(directory,name+'.zip');download(base+name+'.zip',zip);const bytes=await readFile(zip);
  if(createHash('sha256').update(bytes).digest('hex')!==entry[0])throw new Error('Development runtime checksum mismatch.');
  await writeFile(zip+'.sha256',entry[0]+'\n');
  const result=spawnSync('tar.exe',['-xf',zip,'-C',directory],{stdio:'inherit'});if(result.status!==0)throw new Error('Runtime extraction failed.');
}
const result=spawnSync(node,['--version'],{encoding:'utf8'});if(result.status!==0||result.stdout.trim()!==`v${version}`)throw new Error('Development runtime version mismatch.');
console.log(`Workspace development runtime: ${result.stdout.trim()}`);
