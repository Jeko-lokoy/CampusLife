import { z } from 'zod';
import { instantSchema, meetingCreationSchema, meetingDateSchema, meetingSchema, meetingStatusSchema, reasonSchema, uuidSchema } from '../validation/schemas';
import { terminology as t } from '../constants/terminology';

const base = { operationId: uuidSchema, campusId: uuidSchema };
const version = z.number().int().positive();
export const meetingCommandSchema = z.discriminatedUnion('action', [
  z.strictObject({ ...base, action: z.literal('create'), meeting: meetingCreationSchema, originDeviceId: uuidSchema, observedAt: instantSchema }),
  z.strictObject({ ...base, action: z.literal('edit'), meetingId: uuidSchema, expectedVersion: version,
    title: meetingCreationSchema.shape.title, reason: reasonSchema }),
  z.strictObject({ ...base, action: z.enum(['close', 'cancel', 'reopen']), meetingId: uuidSchema, expectedVersion: version, reason: reasonSchema }),
]).refine(command => command.action !== 'create' || command.campusId === command.meeting.campusId, 'Campus must match.');
export type MeetingCommand = z.infer<typeof meetingCommandSchema>;
export type CreateMeetingCommand = Extract<MeetingCommand, { action: 'create' }>;
export const meetingResultSchema = z.strictObject({ status: z.enum(['saved', 'existing', 'conflict']), meeting: meetingSchema });
export const meetingQuerySchema = z.strictObject({ campusId: uuidSchema, status: meetingStatusSchema.optional(),
  from: meetingDateSchema.optional(), to: meetingDateSchema.optional(),
  before: z.strictObject({ date: meetingDateSchema, id: uuidSchema }).optional(), limit: z.number().int().min(1).max(50).default(25),
}).refine(query => !query.from || !query.to || query.from <= query.to, 'Date range must be ordered.');
export type MeetingQuery = z.input<typeof meetingQuerySchema>;
export const meetingPageSchema = z.strictObject({ meetings: z.array(meetingSchema).max(50),
  next: z.strictObject({ date: meetingDateSchema, id: uuidSchema }).nullable() });
export const meetingResolveSchema = z.strictObject({ campusId: uuidSchema, date: meetingDateSchema });
export const meetingResolvedSchema = z.strictObject({ meeting: meetingSchema.nullable() });
export const meetingSetupSchema = meetingCreationSchema;
export function formatMeetingSetup(raw: unknown): string {
  const meeting = meetingSetupSchema.parse(raw);
  return `CLM1:${meeting.campusId}:${meeting.id}:${meeting.meetingDate}:${encodeURIComponent(meeting.title)}`;
}
export function parseMeetingSetup(raw: unknown): z.infer<typeof meetingSetupSchema> | null {
  if (typeof raw !== 'string' || raw.length > 2200 || raw !== raw.trim()) return null;
  const parts = raw.split(':'); if (parts.length !== 5 || parts[0] !== 'CLM1') return null;
  try {
    const result = meetingSetupSchema.safeParse({ campusId: parts[1], id: parts[2], meetingDate: parts[3], title: decodeURIComponent(parts[4]) });
    if (!result.success || formatMeetingSetup(result.data) !== raw) return null;
    return result.data;
  } catch { return null; }
}
export function canTransitionMeeting(current: 'open' | 'closed' | 'cancelled', action: 'close' | 'cancel' | 'reopen' | 'edit'): boolean {
  if (current === 'cancelled') return false;
  if (action === 'edit' || action === 'cancel') return true;
  return action === 'close' ? current === 'open' : current === 'closed';
}
export const meetingCopy = {
  title: 'Campus Meetings', intro: 'Prepare one Campus Meeting per campus per Manila calendar day. Attendance scanning is not available yet.',
  start: t.createMeeting, name: 'Meeting title', date: 'Meeting date (YYYY-MM-DD, Manila)', defaultTitle: 'Weekly Campus Meeting',
  reason: 'Reason for change', save: 'Save Campus Meeting', cancelForm: 'Cancel', edit: 'Edit meeting title',
  close: 'Close Meeting Attendance', cancel: 'Cancel Campus Meeting', reopen: 'Reopen Campus Meeting', confirm: 'Confirm change',
  load: 'Load meetings online', more: 'Load next meeting page', from: 'From date (optional)', to: 'Through date (optional)',
  all: 'All statuses', open: 'Open', closed: 'Closed', cancelled: 'Cancelled',
  empty: 'No Campus Meetings found.', error: 'The meeting request did not complete. Check access and connectivity; reload after a version conflict.',
  invalid: 'Enter a valid title and Manila date. Changes need a reason.',
  signin: 'Sign in and select an assigned campus to access Campus Meetings.', account: 'Open Serving One Account',
  createOffline: 'Save provisional offline setup', cached: 'Load prepared meetings', prepare: 'Prepare on this device',
  select: 'Open prepared meeting on this device', selected: 'Selected Campus Meeting', clear: 'Clear meeting selection',
  provisional: 'Provisional setup — not server-confirmed', confirmed: 'Server-confirmed snapshot',
  offlineNote: 'Prepared records can be used offline under a valid session. Their status can become stale while disconnected.',
  share: 'Show meeting setup code', shareAction: 'Copy / share setup code', shared: 'Setup code copied or share dialog opened.',
  importLabel: 'Shared meeting setup code', importAction: 'Import provisional setup',
  setupNote: 'This setup shares an identifier and title, not authorization. Verify the campus/date with your administrator. Camera import is not implemented; paste the code.',
  pending: 'Saved provisional setups', submit: 'Submit setup online', resolve: 'Check canonical meeting online',
  conflict: 'This campus/date already has a different canonical meeting. Review it before replacing the local selection.',
  accept: 'Use the canonical meeting', notFound: 'No server meeting is reserved for this date yet.',
  saved: 'Campus Meeting saved on the server.', localSaved: 'Setup saved on this device. It is not yet a server meeting.',
  joined: 'Canonical meeting linked. The original setup is retained for recovery.',
  retry: 'Retry the same action after an interrupted response. Cancel does not undo a committed server change.',
  future: 'Select an open meeting, then continue to Scan. Attendance needs synchronization and Time In review before confirmation.',
  localLimit: 'Up to 100 local meetings are shown per page.', localMore: 'Next local meeting page',
} as const;
