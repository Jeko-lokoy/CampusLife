import { z } from 'zod';
import {
  attendanceClassifications, meetingStatuses, roles, studentClassifications,
} from '../constants/domain';

// Transport contracts use UTC ISO instants, not SDK Timestamp or SQLite objects.
export const uuidSchema = z.uuid().transform((id) => id.toLowerCase());
export const instantSchema = z.iso.datetime({ precision: 3 });
export const meetingDateSchema = z.iso.date();
export const roleSchema = z.enum(roles);
export const brotherSisterSchema = z.enum(['brother', 'sister']);
export const studentClassificationSchema = z.enum(studentClassifications);
export const attendanceClassificationSchema = z.enum(attendanceClassifications);
export const meetingStatusSchema = z.enum(meetingStatuses);

const containsControlCharacters = (value: string) => Array.from(value).some((character) => {
  const code = character.charCodeAt(0);
  return code < 32 || code === 127;
});
const text = (max: number) => z.string().trim().min(1).max(max)
  .refine((value) => !containsControlCharacters(value), 'Control characters are not allowed.');
export const actorIdSchema = text(128).refine((value) => !value.includes('/'), 'Invalid account identifier.');
export const reasonSchema = text(1000);
export const qrTokenSchema = z.string().length(43).regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/u);
export const qrPayloadSchema = z.string().length(47).regex(/^CL1:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/u);
export const contactNumberSchema = text(40)
  .regex(/^\+?[0-9 ()-]+$/u).refine((value) => /\d/u.test(value), 'A contact number needs digits.');
const versionSchema = z.number().int().positive();
const timestampFields = { createdAt: instantSchema, updatedAt: instantSchema };
const timestampsInOrder = (value: { createdAt: string; updatedAt: string }) =>
  Date.parse(value.updatedAt) >= Date.parse(value.createdAt);

export const campusSchema = z.strictObject({
  id: uuidSchema, code: text(30).regex(/^[A-Z0-9_-]+$/u), name: text(200),
  active: z.boolean(), version: versionSchema, ...timestampFields,
}).refine(timestampsInOrder, { path: ['updatedAt'], message: 'Update precedes creation.' });

// Deliberately excludes role, history, active state and QR: server/system owns them.
const studentIdentitySchema = z.strictObject({
  id: uuidSchema, campusId: uuidSchema, fullName: text(200), gradeLevel: text(80),
  contactNumber: contactNumberSchema.optional(), classification: studentClassificationSchema,
});
export const studentRegistrationSchema = studentIdentitySchema.extend({ brotherSister: brotherSisterSchema });
export const existingStudentFields = studentIdentitySchema.extend({ brotherSister: brotherSisterSchema.optional() });
export const studentSchema = z.strictObject({
  ...existingStudentFields.shape, qrToken: qrTokenSchema, active: z.boolean(),
  version: versionSchema, ...timestampFields,
}).refine(timestampsInOrder, { path: ['updatedAt'], message: 'Update precedes creation.' });

export const meetingCreationSchema = z.strictObject({
  id: uuidSchema, campusId: uuidSchema, title: text(200), meetingDate: meetingDateSchema,
});
export const meetingSchema = z.strictObject({
  ...meetingCreationSchema.shape, status: meetingStatusSchema, createdBy: actorIdSchema,
  version: versionSchema, ...timestampFields,
}).refine(timestampsInOrder, { path: ['updatedAt'], message: 'Update precedes creation.' });

export const attendanceSchema = z.strictObject({
  id: uuidSchema, meetingId: uuidSchema, studentId: uuidSchema, campusId: uuidSchema,
  meetingDate: meetingDateSchema, meetingStatus: meetingStatusSchema,
  status: z.literal('present'), studentClassificationSnapshot: studentClassificationSchema,
  timeIn: instantSchema, observedDeviceTime: instantSchema, receivedAt: instantSchema.nullable(),
  deviceId: uuidSchema, voidedAt: instantSchema.nullable(),
});

// Caller must supply every relevant valid/void/cancelled record for this student.
export const historyEntrySchema = attendanceSchema.pick({
  meetingId: true, studentId: true, meetingDate: true, meetingStatus: true, voidedAt: true,
});

export const classificationChangeSchema = z.strictObject({
  id: uuidSchema, studentId: uuidSchema, campusId: uuidSchema,
  previousClassification: studentClassificationSchema,
  classification: studentClassificationSchema, effectiveAt: instantSchema,
  recordedAt: instantSchema, changedBy: actorIdSchema, reason: reasonSchema,
}).refine((value) => value.previousClassification !== value.classification,
  { path: ['classification'], message: 'Classification must change.' });

// This is a command, never a client-supplied canonical before/after audit record.
export const attendanceCorrectionSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('add'), meetingId: uuidSchema, studentId: uuidSchema,
    campusId: uuidSchema, timeIn: instantSchema, reason: reasonSchema }),
  z.strictObject({ action: z.literal('correct_time'), meetingId: uuidSchema, studentId: uuidSchema,
    campusId: uuidSchema, timeIn: instantSchema, reason: reasonSchema }),
  z.strictObject({ action: z.literal('void'), meetingId: uuidSchema, studentId: uuidSchema,
    campusId: uuidSchema, reason: reasonSchema }),
  z.strictObject({ action: z.literal('restore'), meetingId: uuidSchema, studentId: uuidSchema,
    campusId: uuidSchema, reason: reasonSchema }),
]);

// Evidence populated from trusted auth/profile/device reads in a later phase.
// Parsing this object does not authenticate its producer or validate JWT signatures.
export const authorizationContextSchema = z.strictObject({
  userId: actorIdSchema, role: roleSchema, claimRole: roleSchema,
  authorizationVersion: versionSchema, claimVersion: versionSchema,
  active: z.boolean(), deviceAuthorized: z.boolean(), campusIds: z.array(uuidSchema),
});
