export function assertDevelopmentRuntime(version=process.versions.node){
  const parts=/^(\d+)\.(\d+)\.(\d+)$/u.exec(version);
  if(!parts||Number(parts[1])!==24||Number(parts[2])<15)throw new Error('CampusLife development requires Node >=24.15.0 <25. Run node scripts/setup-development-runtime.mjs, then scripts/dev-npm.cmd. Firebase Functions retain their separate Node 22 runtime.');
}
