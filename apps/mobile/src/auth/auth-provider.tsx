'use client';

import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';
import { SessionClient, type SessionState } from '@campuslife/auth-client';
import {MobileSessionClient} from './mobile-session';
import { campusPreferences, credentialStore } from './credential-store';

function createClient() {
  try { return new MobileSessionClient({
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    useEmulators: process.env.EXPO_PUBLIC_FIREBASE_USE_EMULATORS,
    host: process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST,
    authPort: process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT,
    firestorePort: process.env.EXPO_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_PORT,
    functionsPort: process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_PORT,
    region: process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION,
  }, credentialStore, Platform.OS !== 'web', fetch, Date.now, campusPreferences); } catch { return null; }
}
const client = createClient();
const AuthContext = createContext<{ client: SessionClient | null; state: SessionState }>({ client, state: { status: 'signedOut' } });
export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<SessionState>(client?.state ?? { status: 'signedOut' });
  useEffect(() => {
    if (!client) return;
    const unsubscribe = client.subscribe(setState);
    void client.restore().catch(() => {});
    const check = async () => { await client.tick(); await client.verify(); };
    const interval = setInterval(() => { if (AppState.currentState === 'active') void check().catch(() => {}); }, 60000);
    const foreground = AppState.addEventListener('change', next => {
      if (next === 'active') void check().catch(() => {});
    });
    return () => { unsubscribe(); clearInterval(interval); foreground.remove(); };
  }, []);
  return <AuthContext.Provider value={{ client, state }}>{children}</AuthContext.Provider>;
}
export function useAuth() { return useContext(AuthContext); }
