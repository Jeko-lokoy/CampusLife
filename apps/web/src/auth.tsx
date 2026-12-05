/* eslint-disable react/only-export-components -- small shared UI/context module */
import {IdleDeadline} from './idle';
import {WebSessionClient} from './session';
import { createContext,useContext,useEffect,useState,type PropsWithChildren } from 'react';
import { browserCampusPreferences,memoryCredentialStore,type SessionState } from '@campuslife/auth-client';
function configure(){try{return new WebSessionClient({projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,useEmulators:import.meta.env.VITE_FIREBASE_USE_EMULATORS,host:import.meta.env.VITE_FIREBASE_EMULATOR_HOST,authPort:import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_PORT,firestorePort:import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR_PORT,functionsPort:import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT,region:import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION},memoryCredentialStore(),false,fetch,Date.now,browserCampusPreferences);}catch{return null;}}
const client=configure();const Context=createContext<{client:WebSessionClient|null;state:SessionState}>({client,state:{status:'signedOut'}});
export function AuthProvider({children}:PropsWithChildren){const[expiring,setExpiring]=useState(false);const[state,setState]=useState<SessionState>(client?.state??{status:'signedOut'});
  useEffect(()=>{if(!client)return;const unsubscribe=client.subscribe(setState);const refresh=()=>{if(document.visibilityState==='visible'&&client.state.status!=='loading')void client.verify().catch(()=>{});};document.addEventListener('visibilitychange',refresh);window.addEventListener('online',refresh);window.addEventListener('offline',refresh);const timer=setInterval(refresh,60000);return()=>{unsubscribe();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh);window.removeEventListener('offline',refresh);};},[]);
  const hasGrant=!!state.grant;
  useEffect(()=>{if(!client||!hasGrant||expiring)return;const idle=new IdleDeadline(Date.now());let stopped=false;const check=()=>{if(stopped||!idle.expired(Date.now()))return;stopped=true;setExpiring(true);void client.signOut().catch(()=>{}).finally(()=>setExpiring(false));};const activity=(event:Event)=>{if(!event.isTrusted)return;check();if(!stopped)idle.touch(Date.now());};const events=['pointerdown','keydown','wheel','touchstart'];for(const event of events)window.addEventListener(event,activity,{passive:true});window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);const timer=setInterval(check,1000);return()=>{clearInterval(timer);for(const event of events)window.removeEventListener(event,activity);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check);};},[hasGrant,expiring]);
  if(expiring)return <main className="welcome"><p role="status">Signing out after 15 minutes of inactivity.</p></main>;
  return <Context.Provider value={{client,state}}>{children}</Context.Provider>;
}
export const useAuth=()=>useContext(Context);
