const {AndroidConfig,withAndroidManifest,withDangerousMod,createRunOncePlugin}=require('expo/config-plugins');
const {mkdir,copyFile}=require('node:fs/promises');
const path=require('node:path');
/** @type {import('expo/config-plugins').ConfigPlugin} */
const withPrivateBackup=config=>{
  config.android={...config.android,allowBackup:false};
  config=withAndroidManifest(config,mod=>{
    const app=AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const expected={'android:fullBackupContent':'@xml/campuslife_backup_rules','android:dataExtractionRules':'@xml/campuslife_data_extraction_rules'};
    for(const [attribute,value]of Object.entries(expected)){
      if(app.$[attribute]&&app.$[attribute]!==value&&app.$[attribute]!=='false')throw new Error(`CampusLife backup policy conflicts with ${attribute}. Remove the other backup policy; keep SecureStore configureAndroidBackup:false.`);
      app.$[attribute]=value;
    }
    app.$['android:allowBackup']='false';return mod;
  });
  return withDangerousMod(config,['android',async mod=>{
    const destination=path.join(mod.modRequest.platformProjectRoot,'app/src/main/res/xml');await mkdir(destination,{recursive:true});
    for(const name of ['campuslife_backup_rules.xml','campuslife_data_extraction_rules.xml'])await copyFile(path.join(__dirname,'android',name),path.join(destination,name));
    return mod;
  }]);
};
module.exports=createRunOncePlugin(withPrivateBackup,'campuslife-private-backup','1.0.0');
