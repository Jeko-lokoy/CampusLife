import { memoryCredentialStore } from '@campuslife/auth-client';

export { browserCampusPreferences as campusPreferences } from '@campuslife/auth-client';

// Browser preview never persists refresh tokens or grants in localStorage.
export const credentialStore = memoryCredentialStore();
