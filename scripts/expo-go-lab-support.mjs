import http from 'node:http';
import {isIP} from 'node:net';
import {networkInterfaces} from 'node:os';
export const callableNames=new Set(["overviewCall", "listCampusesCall", "editCampusCall", "listDirectoryCall", "meetingStatsCall", "listRecordsCall", "listAuditCall", "listDevicesCall", "revokeDeviceCall", "accountDetailsCall", "manageAccountCall", "finishAccountCall", "uploadObservationCall", "reviewObservationCall", "pullChangesCall", "bootstrapPageCall", "listTimeReviewsCall", "processHistoryJobCall", "scanStudentPageCall", "meetingCommandCall", "listMeetingsCall", "resolveMeetingCall", "getQrBatchCall", "replaceQrCall", "studentCommandCall", "listStudentsCall", "classificationHistoryCall", "getAuthorizedCampus", "createCampusCommand", "enrollSession", "refreshSession", "revokeSession", "importPreviewCall", "importStudentCall", "reportPageCall", "rosterPageCall", "authorizeExportCall"]);
export function assertLanHost(host,interfaces=networkInterfaces()){
  if(isIP(host)!==4)throw new Error('Choose a private IPv4 address on this computer.');
  const [a,b]=host.split('.').map(Number);if(!(a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168)))throw new Error('Public, wildcard and loopback listeners are not allowed for the phone lab.');
  if(!Object.values(interfaces).flat().some(item=>item&&!item.internal&&item.address===host))throw new Error('The selected address is not assigned to this computer.');
  return host;
}
export function demoMobileEnvironment(host,inherited=process.env){
  const env={...inherited};for(const key of Object.keys(env))if(key.startsWith('EXPO_PUBLIC_'))delete env[key];delete env.DEBUG;
  return {...env,EXPO_NO_DOTENV:'1',REACT_NATIVE_PACKAGER_HOSTNAME:host,
    EXPO_PUBLIC_FIREBASE_API_KEY:'demo-api-key',EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN:'demo-campuslife.firebaseapp.com',EXPO_PUBLIC_FIREBASE_PROJECT_ID:'demo-campuslife',EXPO_PUBLIC_FIREBASE_APP_ID:'demo-app-id',EXPO_PUBLIC_FIREBASE_USE_EMULATORS:'true',EXPO_PUBLIC_FIREBASE_EMULATOR_HOST:host,EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT:'9099',EXPO_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_PORT:'8080',EXPO_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_PORT:'5001',EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION:'us-central1'};
}
export function allowedLabRoute(service,url){
  if(service==='auth')return /^\/(?:identitytoolkit\.googleapis\.com\/v1\/accounts:(?:signInWithPassword|signInWithCustomToken)|securetoken\.googleapis\.com\/v1\/token)\?key=demo-api-key$/u.test(url);
  if(service!=='functions')return false;
  const match=/^\/demo-campuslife\/us-central1\/([A-Za-z][A-Za-z0-9]*)$/u.exec(url);return !!match&&callableNames.has(match[1]);
}
const response=(res,status,message)=>{if(res.writableEnded||res.destroyed)return;if(res.headersSent){res.destroy();return;}res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({error:message}));};
export function createLabServer(service,upstreamPort,{maxBytes=1024*1024}={}){
  if(!['auth','functions'].includes(service)||!Number.isInteger(upstreamPort)||upstreamPort<1||upstreamPort>65535)throw new Error('Invalid local lab service.');
  const server=http.createServer((req,res)=>{
    if(req.method==='GET'&&req.url==='/campuslife-lab-health'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({project:'demo-campuslife',service,mode:'synthetic-lab'}));return;}
    if(req.method!=='POST'||!allowedLabRoute(service,req.url??'')){req.resume();response(res,404,'Route unavailable in phone lab.');return;}
    if(/^Bearer owner$/iu.test(req.headers.authorization??'')){req.resume();response(res,403,'Emulator owner access is unavailable.');return;}
    const type=(req.headers['content-type']??'').split(';')[0];if(!['application/json','application/x-www-form-urlencoded'].includes(type)){req.resume();response(res,415,'Unsupported content type.');return;}
    if(Number(req.headers['content-length'])>maxBytes){req.resume();response(res,413,'Request exceeds lab limit.');return;}
    const chunks=[];let size=0,rejected=false;
    req.on('data',chunk=>{size+=chunk.length;if(size>maxBytes){rejected=true;chunks.length=0;response(res,413,'Request exceeds lab limit.');}else if(!rejected)chunks.push(chunk);});
    req.on('error',()=>response(res,400,'Incomplete request.'));
    req.on('end',()=>{
      if(rejected||res.writableEnded)return;const body=Buffer.concat(chunks);
      const headers={'content-type':type,'content-length':body.length,...(req.headers.authorization?{authorization:req.headers.authorization}:{})};
      const upstream=http.request({hostname:'127.0.0.1',port:upstreamPort,path:req.url,method:'POST',headers},reply=>{
        res.writeHead(reply.statusCode??502,{'content-type':reply.headers['content-type']??'application/json','cache-control':'no-store'});reply.on('error',()=>res.destroy());reply.pipe(res);
      });
      upstream.setTimeout(120000,()=>upstream.destroy());upstream.on('error',()=>response(res,502,'Local emulator unavailable.'));res.on('close',()=>{if(!res.writableEnded)upstream.destroy();});upstream.end(body);
    });
  });
  server.requestTimeout=15000;server.headersTimeout=10000;server.on('upgrade',(_req,socket)=>socket.destroy());return server;
}
export async function requireLocalEmulators(){
  const result=await fetch('http://127.0.0.1:4400/emulators',{signal:AbortSignal.timeout(5000)});if(!result.ok)throw new Error('Local emulator hub is unavailable.');const data=await result.json();
  for(const[name,port]of [['auth',9099],['functions',5001]])if(data[name]?.host!=='127.0.0.1'||data[name]?.port!==port)throw new Error('Start the approved localhost demo emulators before opening the phone lab.');
}
export async function openLabGateway(host){
  assertLanHost(host);await requireLocalEmulators();const servers=[];
  const close=()=>Promise.all(servers.map(server=>new Promise(resolve=>server.close(()=>resolve()))));
  try{for(const[name,port]of [['auth',9099],['functions',5001]]){const server=createLabServer(name,port);servers.push(server);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{server.removeListener('error',reject);resolve();});});}}catch(error){await close();throw error;}
  return{close};
}

/** Offline feature exploration should not depend on a live Fast Refresh socket. */
export function labMetroArguments(development=false,clearCache=false){return ['start','--go','--lan','--port','8089',...(development?[]:['--no-dev','--minify']),...(clearCache?['--clear']:[])];}
