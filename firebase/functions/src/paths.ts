import { meetingDateSchema, uuidSchema } from '@campuslife/shared';

export function attendancePath(campusId: string, meetingId: string, studentId: string): string {
  return `campuses/${uuidSchema.parse(campusId)}/meetings/${uuidSchema.parse(meetingId)}/attendance/${uuidSchema.parse(studentId)}`;
}
export function meetingSlotPath(campusId: string, date: string): string {
  return `campuses/${uuidSchema.parse(campusId)}/meeting_slots/${meetingDateSchema.parse(date)}`;
}
