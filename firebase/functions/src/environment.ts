export const demoProjectId = 'demo-campuslife';

export function assertEmulatorEnvironment(env: NodeJS.ProcessEnv = process.env): void {
  const project = env.GCLOUD_PROJECT ?? env.GOOGLE_CLOUD_PROJECT;
  if (project !== demoProjectId ||
    (env.GCLOUD_PROJECT && env.GCLOUD_PROJECT !== demoProjectId) ||
    (env.GOOGLE_CLOUD_PROJECT && env.GOOGLE_CLOUD_PROJECT !== demoProjectId) ||
    !env.FIRESTORE_EMULATOR_HOST || !env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Backend is local-only: require demo-campuslife Auth and Firestore emulators.');
  }
  for (const host of [env.FIRESTORE_EMULATOR_HOST, env.FIREBASE_AUTH_EMULATOR_HOST]) {
    if (!/^127\.0\.0\.1:\d+$/u.test(host)) throw new Error('Only loopback emulator hosts are allowed.');
  }
}
