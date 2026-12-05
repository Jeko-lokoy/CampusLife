import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { chunkedCredentialStore, type CampusPreferences } from '@campuslife/auth-client';

async function campusKey(uid: string) {
  return 'campuslife.campus.' + await digestStringAsync(CryptoDigestAlgorithm.SHA256, uid);
}
export const campusPreferences: CampusPreferences = {
  read: async uid => SecureStore.getItemAsync(await campusKey(uid)),
  write: async (uid, campus) => SecureStore.setItemAsync(await campusKey(uid), campus,
    { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
};

export const credentialStore = chunkedCredentialStore({
  get: key => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  remove: key => SecureStore.deleteItemAsync(key),
});
