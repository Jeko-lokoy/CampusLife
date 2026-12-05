import type { z } from 'zod';
import type { permissions } from '../constants/domain';
import type {
  attendanceClassificationSchema, attendanceCorrectionSchema, attendanceSchema,
  authorizationContextSchema, campusSchema, classificationChangeSchema,
  historyEntrySchema, meetingCreationSchema, meetingSchema, meetingStatusSchema,
  roleSchema, brotherSisterSchema, studentClassificationSchema, studentRegistrationSchema, studentSchema,
} from '../validation/schemas';

export type Role = z.infer<typeof roleSchema>;
export type Permission = typeof permissions[number];
export type StudentClassification = z.infer<typeof studentClassificationSchema>;
export type AttendanceClassification = z.infer<typeof attendanceClassificationSchema>;
export type MeetingStatus = z.infer<typeof meetingStatusSchema>;
export type Campus = z.infer<typeof campusSchema>;
export type BrotherSister = z.infer<typeof brotherSisterSchema>;
export type StudentRegistration = z.infer<typeof studentRegistrationSchema>;
export type Student = z.infer<typeof studentSchema>;
export type MeetingCreation = z.infer<typeof meetingCreationSchema>;
export type Meeting = z.infer<typeof meetingSchema>;
export type Attendance = z.infer<typeof attendanceSchema>;
export type AttendanceHistoryEntry = z.infer<typeof historyEntrySchema>;
export type ClassificationChange = z.infer<typeof classificationChangeSchema>;
export type AttendanceCorrection = z.infer<typeof attendanceCorrectionSchema>;
export type AuthorizationContext = z.infer<typeof authorizationContextSchema>;
