import { z } from 'zod';
import { canPerform, offlineGrantValid, sessionGrantSchema, type Permission, type SessionGrant } from '@campuslife/shared';
export { chunkedCredentialStore } from './chunked-store';

const port = z.string().regex(/^\d{1,5}$/u).refine(p => Number(p) > 0 && Number(p) <= 65535);
const configuration = z.strictObject({
  projectId: z.literal('demo-campuslife'), useEmulators: z.literal('true'),
  host: z.string().regex(/^(localhost|127\.0\.0\.1|10\.(?:\d{1,3}\.){2}\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/u),
  authPort: port, firestorePort: port, functionsPort: port, region: z.literal('us-central1'),
});
export type EmulatorConfig = z.infer<typeof configuration>;
export function emulatorConfig(raw: unknown): EmulatorConfig { return configuration.parse(raw); }
export interface CredentialStore {
  read(): Promise<string | null>; write(value: string): Promise<void>; clear(): Promise<void>;
}
export interface CampusPreferences {
  read(uid: string): Promise<string | null>;
  write(uid: string, campusId: string): Promise<void>;
}
export const browserCampusPreferences: CampusPreferences = {
  async read(uid) { return globalThis.localStorage.getItem('campuslife.campus.' + uid); },
  async write(uid, campus) { globalThis.localStorage.setItem('campuslife.campus.' + uid, campus); },
};
export function memoryCredentialStore(): CredentialStore {
  let value: string | null = null;
  return { read: async () => value, write: async next => { value = next; }, clear: async () => { value = null; } };
}
const recordSchema = z.strictObject({ refreshToken: z.string().min(1), grant: sessionGrantSchema,
  lastObservedAt: z.number().int().nonnegative(), localVerifiedAt: z.number().int().nonnegative() });
type RecordData = z.infer<typeof recordSchema>;
export type SessionStatus = 'signedOut' | 'online' | 'offline' | 'locked' | 'loading';
export interface SessionState { status: SessionStatus; grant?: SessionGrant; selectedCampusId?: string; }
export class SessionError extends Error {
  readonly kind: 'network' | 'denied' | 'storage';
  readonly httpStatus?: number;
  constructor(kind: 'network' | 'denied' | 'storage', httpStatus?: number) { super('Session verification failed.'); this.kind = kind; this.httpStatus = httpStatus; }
}

/** Firebase REST transport; never initializes an SDK that could fall back to production. */
export class SessionClient {
  private record: RecordData | null = null;
  private idToken: string | null = null;
  private busy = false;
  private listeners = new Set<(state: SessionState) => void>();
  state: SessionState = { status: 'signedOut' };
  private readonly config: EmulatorConfig;
  private readonly store: CredentialStore;
  private readonly allowOffline: boolean;
  private readonly transport: typeof fetch;
  private readonly now: () => number;
  private preferenceWrite: Promise<void> = Promise.resolve();
  private preferredCampus?: string;
  private readonly preferences?: CampusPreferences;
  constructor(config: unknown, store: CredentialStore, allowOffline: boolean,
    transport: typeof fetch = fetch, now = Date.now, preferences?: CampusPreferences) {
    this.preferences = preferences;
    this.config = emulatorConfig(config);
    this.store = store; this.allowOffline = allowOffline; this.transport = transport.bind(globalThis); this.now = now;
  }
  subscribe(listener: (state: SessionState) => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  private publish(status: SessionStatus) {
    const selected = this.preferredCampus;
    this.state = { status, ...(this.record ? { grant: this.record.grant,
      selectedCampusId: this.record.grant.campuses.some(c => c.id === selected) ? selected : this.record.grant.campuses[0]?.id } : {}) };
    for (const listener of this.listeners) listener(this.state);
  }
  selectCampus(id: string) {
    if (!this.record?.grant.campuses.some(c => c.id === id) || !this.canDisplayMeetingCache(id)) throw new SessionError('denied');
    const uid = this.record.grant.userId;
    this.preferredCampus = id;
    this.publish(this.state.status);
    this.preferenceWrite = this.preferenceWrite.then(() => this.preferences?.write(uid, id)).catch(() => {});
    return this.preferenceWrite;
  }
  private async loadPreference(uid: string) {
    await this.preferenceWrite;
    this.preferredCampus = await this.preferences?.read(uid).catch(() => null) ?? undefined;
  }
  /** Future UI/repository entry points must check at action time, not rely on a timer. */
  canAccess(permission: Permission, campusId?: string): boolean {
    return ['online', 'offline'].includes(this.state.status) && this.grantAllows(permission, campusId);
  }
  /** Native local capture must not wait for an in-flight network refresh. Known denial clears the grant. */
  canDisplayWebWorkspace(): boolean { return ['online','loading'].includes(this.state.status) && !!this.record && this.usableOffline(); }
  canRecordOfflineAttendance(campusId: string): boolean {
    return this.allowOffline && ['online','offline','loading'].includes(this.state.status) && this.grantAllows('record_attendance',campusId);
  }
  /** Keep an existing authorized workspace mounted during refresh, never expose expired cache on restore. */
  canDisplayStudentCache(campusId: string): boolean {
    return ['online', 'offline', 'loading'].includes(this.state.status) && this.grantAllows('view_students', campusId);
  }
  canDisplayMeetingCache(campusId: string): boolean {
    return ['online', 'offline', 'loading'].includes(this.state.status) && this.grantAllows('view_meeting_records', campusId);
  }
  protected grantAllows(permission: Permission, campusId?: string): boolean {
    const grant = this.record?.grant;
    return !!grant && this.usableOffline() &&
      canPerform({ userId: grant.userId, role: grant.role, claimRole: grant.role,
        authorizationVersion: grant.authorizationVersion, claimVersion: grant.authorizationVersion,
        active: true, deviceAuthorized: true, campusIds: grant.campuses.map(c => c.id) }, permission, campusId);
  }
  private async request(url: string, body: unknown, token?: string) {
    const controller = new AbortController();
    // Local Functions cold starts can be slow; timeout remains bounded and visible.
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await this.transport(url, { method: 'POST', headers: { 'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), signal: controller.signal });
      if (!response.ok) throw new SessionError('denied', response.status);
      try { return await response.json() as unknown; }
      catch { throw new SessionError(controller.signal.aborted ? 'network' : 'denied'); }
    } catch (error) {
      if (error instanceof SessionError) throw error;
      throw new SessionError('network');
    } finally { clearTimeout(timeout); }
  }
  private async auth(method: string, body: unknown) {
    const c = this.config;
    return z.object({ idToken: z.string().min(1), refreshToken: z.string().min(1) }).parse(await this.request(
      `http://${c.host}:${c.authPort}/identitytoolkit.googleapis.com/v1/accounts:${method}?key=demo-api-key`, body));
  }
  private async callable(name: string, token: string, data: unknown = {}) {
    const c = this.config;
    return z.object({ result: z.unknown() }).parse(await this.request(
      `http://${c.host}:${c.functionsPort}/${c.projectId}/${c.region}/${name}`, { data }, token)).result;
  }
  /** Refreshes online first; canonical data commands never fall back to cached authorization. */
  async authorizedCall(name: 'importPreviewCall'|'importStudentCall'|'reportPageCall'|'rosterPageCall'|'authorizeExportCall'|'getAuthorizedCampus'|'createCampusCommand' | 'studentCommandCall' | 'listStudentsCall' | 'classificationHistoryCall' | 'getQrBatchCall' | 'replaceQrCall' | 'meetingCommandCall' | 'listMeetingsCall' | 'resolveMeetingCall' | 'scanStudentPageCall' | 'uploadObservationCall' | 'reviewObservationCall' | 'pullChangesCall' | 'bootstrapPageCall' | 'listTimeReviewsCall' | 'processHistoryJobCall' | 'listCampusesCall' | 'editCampusCall' | 'listDirectoryCall' | 'accountDetailsCall' | 'manageAccountCall' | 'finishAccountCall' | 'meetingStatsCall' | 'listRecordsCall' | 'listAuditCall' | 'listDevicesCall' | 'revokeDeviceCall' | 'overviewCall', data: unknown): Promise<unknown> {
    await this.verify();
    const token = this.idToken;
    if (this.state.status !== 'online' || !token) throw new SessionError('network');
    try { return await this.callable(name, token, data); }
    catch (error) {
      // Revocation may happen between refresh and the command's transaction.
      if (error instanceof SessionError && (error.httpStatus === 401 || error.httpStatus === 403)) {
        this.record = null; this.idToken = null; this.publish('locked');
        try { await this.store.clear(); } catch { throw new SessionError('storage'); }
      }
      throw error;
    }
  }
  private async save(record: RecordData) {
    try { await this.store.write(JSON.stringify(record)); } catch { this.record = null; this.idToken = null; this.publish('locked'); throw new SessionError('storage'); }
    this.record = record;
  }
  private async exclusive(task: () => Promise<void>) {
    if (this.busy) throw new SessionError('denied');
    this.busy = true;
    try { await task(); } finally { this.busy = false; }
  }
  async restore() { return this.exclusive(async () => {
    this.publish('loading');
    try {
      const raw = await this.store.read();
      this.record = raw ? recordSchema.parse(JSON.parse(raw)) : null;
    } catch { this.record = null; this.publish('locked'); throw new SessionError('storage'); }
    if (!this.record) { this.publish('signedOut'); return; }
    await this.loadPreference(this.record.grant.userId);
    await this.verifyInternal();
  }); }
  async signIn(email: string, password: string) { return this.exclusive(async () => {
    this.publish('loading');
    const startedAt = this.now();
    try {
      await this.store.clear(); this.record = null; this.idToken = null;
      const credentials = await this.auth('signInWithPassword', { email: email.trim(), password, returnSecureToken: true });
      const enrolled = z.object({ grant: sessionGrantSchema, customToken: z.string() }).parse(
        await this.callable('enrollSession', credentials.idToken));
      const session = await this.auth('signInWithCustomToken', { token: enrolled.customToken, returnSecureToken: true });
      await this.loadPreference(enrolled.grant.userId);
      this.idToken = session.idToken;
      await this.save({ refreshToken: session.refreshToken, grant: enrolled.grant, lastObservedAt: this.now(), localVerifiedAt: startedAt });
      this.publish('online');
    } catch (error) { this.idToken = null; this.record = null; this.publish(error instanceof SessionError && error.kind !== 'storage' ? 'signedOut' : 'locked'); throw error; }
  }); }
  async verify() { return this.exclusive(() => this.verifyInternal()); }
  private async verifyInternal() {
    if (!this.record) { this.publish('signedOut'); return; }
    this.publish('loading');
    const startedAt = this.now();
    try {
      const c = this.config;
      const refreshed = z.object({ id_token: z.string(), refresh_token: z.string(), user_id: z.string() }).parse(
        await this.request(`http://${c.host}:${c.authPort}/securetoken.googleapis.com/v1/token?key=demo-api-key`,
          { grant_type: 'refresh_token', refresh_token: this.record.refreshToken }));
      this.idToken = refreshed.id_token;
      const result = z.object({ grant: sessionGrantSchema }).parse(await this.callable('refreshSession', this.idToken));
      if (result.grant.userId !== this.record.grant.userId || result.grant.deviceId !== this.record.grant.deviceId ||
        refreshed.user_id !== result.grant.userId) throw new SessionError('denied');
      await this.save({ refreshToken: refreshed.refresh_token, grant: result.grant, lastObservedAt: this.now(), localVerifiedAt: startedAt });
      this.publish('online');
    } catch (error) {
      this.idToken = null;
      if (error instanceof SessionError && error.kind === 'network' && this.allowOffline && this.usableOffline()) {
        await this.save({ ...this.record!, lastObservedAt: this.now() }); this.publish('offline'); return;
      }
      // A known denial invalidates the cached grant; it must not reopen on the next offline restart.
      if (!(error instanceof SessionError && error.kind === 'network')) {
        this.record = null; this.publish('locked');
        try { await this.store.clear(); } catch { throw new SessionError('storage'); }
      }
      this.publish('locked'); throw error;
    }
  }
  private usableOffline() {
    if (!this.record) return false;
    // Measure elapsed device time against the server-issued duration, tolerating clock skew at login.
    const elapsed = this.now() - this.record.localVerifiedAt;
    const serverNow = this.record.grant.issuedAt + elapsed;
    const lastServer = this.record.grant.issuedAt + this.record.lastObservedAt - this.record.localVerifiedAt;
    return offlineGrantValid(this.record.grant, serverNow, lastServer);
  }
  /** Call on foreground/timer; persist the high-water clock before presenting authorized work. */
  async tick() {
    if (this.busy || !this.record || !['online', 'offline'].includes(this.state.status)) return;
    return this.exclusive(async () => {
      if (!this.usableOffline()) { this.idToken = null; this.publish('locked'); return; }
      await this.save({ ...this.record!, lastObservedAt: this.now() });
    });
  }
  async signOut() { return this.exclusive(async () => {
    // Local removal is mandatory even when the network cannot revoke the server device.
    try { if (this.idToken) await this.callable('revokeSession', this.idToken); } catch { /* bounded offline exposure documented */ }
    this.idToken = null; this.record = null;
    try { await this.store.clear(); } catch { this.publish('locked'); throw new SessionError('storage'); }
    this.publish('signedOut');
  }); }
}
