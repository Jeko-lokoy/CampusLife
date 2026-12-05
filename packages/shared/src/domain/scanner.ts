import { z } from 'zod';
import { studentSchema, uuidSchema } from '../validation/schemas';

// Purpose-specific DTO: no phone number, account data or unrelated history.
const {contactNumber:omittedContact,...scanFields}=studentSchema.shape;void omittedContact;
export const scanStudentSchema=z.strictObject(scanFields);
export type ScanStudent=z.infer<typeof scanStudentSchema>;
export const scanPageQuerySchema=z.strictObject({campusId:uuidSchema,after:uuidSchema.optional()});
export const scanPageSchema=z.strictObject({students:z.array(scanStudentSchema).max(100),next:uuidSchema.nullable()});
export const scannerCopy={title:'QR Attendance',intro:'Choose a meeting, prepare students, and scan their QR stickers.',
  setup:'Sign in, select an open Campus Meeting and prepare students on a native device.',
  nativeOnly:'Camera attendance and SQLite storage are available only in the native app. The browser does not simulate offline attendance.',
  prepare:'Prepare student cache online',more:'Prepare next student page',prepared:'Student page saved on this device.',
  cacheNote:'Preparation is manual and paged. Cached status and QR revocations can become stale offline. Only known local students can be scanned.',
  start:'Start scanning',stop:'Pause scanning',permission:'Allow camera access',denied:'Camera permission is required. Enable it in system settings if access is blocked.',
  cameraError:'The camera could not start. Pause and retry, or check device settings.',
  saved:'Present saved on this device',duplicate:'Already recorded on this device for this meeting.',
  invalid:'Invalid student QR code.',unknown:'Student is not in this device cache. Check the campus and prepare the student cache.',
  wrong_campus:'This QR belongs to a different cached campus.',inactive:'This student is archived or inactive in the local cache.',
  closed:'Select an open prepared meeting.',deniedAccess:'A valid session with attendance permission is required.',
  storage:'Attendance was not confirmed. Check device storage and retry. A duplicate response can mean an earlier commit succeeded.',
  provisional:'New/Returning counts remain provisional while local or downloaded history is incomplete.',pending:'Pending upload',total:'Gathered in this cached meeting',newOne:'New One',returning:'Returning One',
  pendingNote:'Counts use downloaded confirmed records and pending observations on this device. They can be incomplete offline.',
  feedbackUnavailable:'Saved, but sound or vibration was unavailable.',
  summaryUnavailable:'Attendance saved. Local counts could not be refreshed.',
  recent:'Load recent local records',recentNote:'Latest 25 observations on this device, ordered by device time. Original observations are retained after alias resolution.',
  settings:'Open camera settings',
  prepareError:'Student preparation did not complete. Check access and connectivity. Previously saved cache records are retained.',
  savedNotice:'Saved locally. Check Synchronization for current upload and review status.',
} as const;
