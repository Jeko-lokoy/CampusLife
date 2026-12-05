import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {withPlugins,compileModsAsync,XML,type ConfigPlugin} from 'expo/config-plugins';
const loadPlugin=createRequire(path.resolve('tests/backup.test.ts'));
const plugin=loadPlugin('../plugins/with-private-backup.cjs') as ConfigPlugin;
const domains=['root','file','database','sharedpref','external','device_root','device_file','device_database','device_sharedpref'];
async function cleanup(root:string){const parent=path.resolve(tmpdir())+path.sep;if(!root.startsWith(parent+'campuslife-backup-'))throw new Error('Unexpected test directory.');await rm(root,{recursive:true,force:true});}
async function fixture(run:(root:string)=>Promise<void>,extra=''){
  const root=await mkdtemp(path.join(tmpdir(),'campuslife-backup-'));try{
    const manifest=path.join(root,'android/app/src/main/AndroidManifest.xml');await mkdir(path.dirname(manifest),{recursive:true});
    await writeFile(manifest,`<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="invalid.example.campuslife"><uses-permission android:name="android.permission.CAMERA"/><application android:name=".MainApplication" android:label="Synthetic CampusLife" android:allowBackup="true" ${extra}/></manifest>`);
    await run(root);
  }finally{await cleanup(root);}
}
async function apply(root:string){return compileModsAsync(withPlugins({name:'Synthetic CampusLife',slug:'synthetic-campuslife',_internal:{projectRoot:process.cwd()}},[['expo-secure-store',{configureAndroidBackup:false}],plugin,plugin]),{projectRoot:root,platforms:['android']});}
test('native backup plugin composes with SecureStore, writes rules and preserves unrelated manifest values',async()=>fixture(async root=>{
  await apply(root);await apply(root);
  const manifest=await readFile(path.join(root,'android/app/src/main/AndroidManifest.xml'),'utf8');const xml=await XML.parseXMLAsync(manifest) as {manifest:{application:Array<{$:Record<string,string>}>}};
  const app=xml.manifest.application[0].$;assert.equal(app['android:allowBackup'],'false');assert.equal(app['android:fullBackupContent'],'@xml/campuslife_backup_rules');assert.equal(app['android:dataExtractionRules'],'@xml/campuslife_data_extraction_rules');assert.equal(app['android:label'],'Synthetic CampusLife');assert.ok(manifest.includes('android.permission.CAMERA'));
  const resources=path.join(root,'android/app/src/main/res/xml');const legacy=await XML.parseXMLAsync(await readFile(path.join(resources,'campuslife_backup_rules.xml'),'utf8')) as Record<string,{exclude:Array<{$:{domain:string;path:string}}>}>;
  assert.deepEqual(legacy['full-backup-content'].exclude.map(row=>row.$),domains.map(domain=>({domain,path:'.'})));
  const modern=await XML.parseXMLAsync(await readFile(path.join(resources,'campuslife_data_extraction_rules.xml'),'utf8')) as Record<string,Record<string,Array<{exclude:Array<{$:{domain:string;path:string}}> }>>>;
  for(const mode of ['cloud-backup','device-transfer'])assert.deepEqual(modern['data-extraction-rules'][mode][0].exclude.map(row=>row.$),domains.map(domain=>({domain,path:'.'})));
}));
test('a conflicting third-party backup policy fails closed instead of silently replacing exclusions',async()=>fixture(async root=>{await assert.rejects(apply(root),/backup policy conflicts/u);},'android:fullBackupContent="@xml/another_policy"'));
