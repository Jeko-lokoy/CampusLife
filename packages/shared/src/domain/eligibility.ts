import { z } from 'zod';
import { meetingSchema, studentSchema } from '../validation/schemas';

const eligibilitySchema = z.strictObject({
  student: studentSchema, meeting: meetingSchema, alreadyRecorded: z.boolean(),
});
export type AttendanceEligibility = { eligible: true } | {
  eligible: false;
  reason: 'wrong_campus' | 'inactive_student' | 'meeting_not_open' | 'duplicate_attendance';
};

/** Current captures only, not delayed sync replay. Still authorize and persist atomically. */
export function checkAttendanceEligibility(input: unknown): AttendanceEligibility {
  const { student, meeting, alreadyRecorded } = eligibilitySchema.parse(input);
  if (student.campusId !== meeting.campusId) return { eligible: false, reason: 'wrong_campus' };
  if (!student.active) return { eligible: false, reason: 'inactive_student' };
  if (meeting.status !== 'open') return { eligible: false, reason: 'meeting_not_open' };
  if (alreadyRecorded) return { eligible: false, reason: 'duplicate_attendance' };
  return { eligible: true };
}
