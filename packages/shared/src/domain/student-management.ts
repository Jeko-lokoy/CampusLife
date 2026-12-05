import { z } from 'zod';
import { actorIdSchema, instantSchema, qrTokenSchema, reasonSchema, studentClassificationSchema, studentRegistrationSchema, existingStudentFields, uuidSchema } from '../validation/schemas';
import { normalizeStudentName } from './students';

function validSearchName(name: string) { try { normalizeStudentName(name); return true; } catch { return false; } }

const version = z.number().int().positive();
export const studentViewSchema = z.strictObject({ ...existingStudentFields.shape,
  active: z.boolean(), version, createdAt: instantSchema, updatedAt: instantSchema });
export type StudentView = z.infer<typeof studentViewSchema>;
const commandBase = { operationId: uuidSchema, campusId: uuidSchema };
export const studentCommandSchema = z.discriminatedUnion('action', [
  z.strictObject({ ...commandBase, action: z.literal('register'), student: existingStudentFields,
    qrToken: qrTokenSchema.optional(),
    originDeviceId: uuidSchema, observedAt: instantSchema, acknowledgeDuplicate: z.boolean() }),
  z.strictObject({ ...commandBase, action: z.literal('edit'), studentId: uuidSchema, expectedVersion: version,
    details: existingStudentFields.pick({ fullName: true, gradeLevel: true, contactNumber: true, brotherSister: true }), acknowledgeDuplicate: z.boolean() }),
  z.strictObject({ ...commandBase, action: z.literal('archive'), studentId: uuidSchema, expectedVersion: version, reason: reasonSchema }),
  z.strictObject({ ...commandBase, action: z.literal('classify'), studentId: uuidSchema, expectedVersion: version,
    classification: studentClassificationSchema, reason: reasonSchema }),
]).refine(c => c.action !== 'register' || c.campusId === c.student.campusId, 'Campus must match.')
  .refine(c => c.action === 'register' ? validSearchName(c.student.fullName) : c.action === 'edit' ? validSearchName(c.details.fullName) : true, 'Name is too long after normalization.');
export type StudentCommand = z.infer<typeof studentCommandSchema>;
export type RegistrationCommand = Extract<StudentCommand, { action: 'register' }>;
export const studentCommandResultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('saved'), student: studentViewSchema }),
  z.strictObject({ status: z.literal('duplicate'), matches: z.number().int().positive(), truncated: z.boolean() }),
]);
export const studentCursorSchema = z.strictObject({ name: z.string().max(400), id: uuidSchema });
export const studentQuerySchema = z.strictObject({ campusId: uuidSchema, prefix: z.string().trim().max(200).refine(p => !p || validSearchName(p)).default(''),
  active: z.boolean().default(true), classification: studentClassificationSchema.optional(),
  gradeLevel: studentRegistrationSchema.shape.gradeLevel.optional(),
  brotherSister: z.enum(['brother', 'sister', 'unspecified']).optional(),
  cursor: studentCursorSchema.optional(),direction:z.enum(['asc','desc']).default('asc'), limit: z.number().int().min(1).max(50).default(25) });
export type StudentQuery = z.input<typeof studentQuerySchema>;
export const studentPageSchema = z.strictObject({ students: z.array(studentViewSchema).max(50), next: studentCursorSchema.nullable() });
export const classificationEventSchema = z.strictObject({ id: uuidSchema, studentId: uuidSchema, campusId: uuidSchema,
  studentVersion: version,
  kind: z.enum(['registered', 'changed']), previousClassification: studentClassificationSchema.nullable(),
  classification: studentClassificationSchema, effectiveAt: instantSchema, recordedAt: instantSchema,
  changedBy: actorIdSchema, reason: reasonSchema });
export const historyQuerySchema = z.strictObject({ campusId: uuidSchema, studentId: uuidSchema,
  before: z.strictObject({ version, id: uuidSchema }).optional() });
export const historyPageSchema = z.strictObject({ events: z.array(classificationEventSchema).max(25),
  next: z.strictObject({ version, id: uuidSchema }).nullable() });
export const studentCopy = {
  title: 'Campus Students', intro: 'Manage students within your selected campus. Use synthetic records only in this development build.',
  signIn: 'Sign in to access Campus Students', account: 'Open Serving One Account',
  campus: 'Campus', name: 'Full name', grade: 'Grade or year level', contact: 'Contact number (optional)',
  brotherSister: 'Brother/Sister', chooseBrotherSister: 'Choose Brother or Sister for this registration.',
  legacyRegistrationSaved: 'This registration was already saved. Open the student to update Brother/Sister.',
  classification: 'Student classification', search: 'Name begins with', searchAction: 'Search students',
  all: 'All classifications', gradeFilter: 'Grade or year filter (optional)', active: 'Active students', archived: 'Archived students',
  add: 'Add a Student', save: 'Save student', saveDetails: 'Save details', cancel: 'Cancel',
  edit: 'Edit details', archive: 'Archive student', classify: 'Change classification', reason: 'Reason',
  confirmArchive: 'Confirm archive', confirmClassify: 'Confirm classification change',
  history: 'Classification history', registered: 'Initial classification', changed: 'Classification changed',
  duplicate: 'A matching name exists in this campus. This is only a possible duplicate; records will not be merged.',
  duplicateIncomplete: 'Offline duplicate checking covers only saved drafts, not all server records.',
  separate: 'Save as a separate student', empty: 'No students found for these filters.',
  load: 'Load students online', more: 'Load next page', loading: 'Loading students…',
  error: 'The request did not complete. Check access and connectivity. A newer edit may require reloading the student.',
  validation: 'Enter a full name, grade or year, the required classifications, and a valid optional contact number. Changes require a reason.',
  saved: 'Student saved on the server.', pendingSaved: 'Registration saved on this device. It has not been submitted to the server.',
  pending: 'Saved registrations awaiting submission', submit: 'Submit saved registration',
  pendingHint: 'Up to 100 saved registrations are shown. Submitting these reveals any remaining saved registrations.',
  duplicateSubmit: 'Submit as a separate student', noPending: 'No saved registrations for this account and campus.',
  offline: 'New registrations save on this device before submission. Changes to existing students require internet.',
  web: 'Browser registration is online only. No offline draft persistence is provided in the browser.',
  historyEmpty: 'No classification events on this page.', historyMore: 'Load earlier history',
  current: 'Current classification', target: 'New classification', savedAt: 'Effective time (Manila)',
  retryNote: 'If the connection is interrupted, retry this action before starting another registration. Cancel does not undo a server save.',
} as const;
