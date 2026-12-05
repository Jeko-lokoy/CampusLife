import { z } from 'zod';
import type { AttendanceClassification, AttendanceHistoryEntry } from '../types';
import {
  attendanceClassificationSchema, historyEntrySchema, instantSchema, meetingDateSchema,
  meetingStatusSchema, studentClassificationSchema, uuidSchema,
} from '../validation/schemas';

function canonicalHistory(input: unknown): AttendanceHistoryEntry[] {
  const history = z.array(historyEntrySchema).parse(input);
  const unique = new Map<string, AttendanceHistoryEntry>();
  for (const row of history) {
    const key = `${row.meetingId}/${row.studentId}`;
    const previous = unique.get(key);
    if (previous && (previous.meetingDate !== row.meetingDate ||
      previous.meetingStatus !== row.meetingStatus || previous.voidedAt !== row.voidedAt)) {
      throw new Error('Conflicting canonical history requires reconciliation.');
    }
    unique.set(key, row);
  }
  return [...unique.values()].filter((row) => row.voidedAt === null && row.meetingStatus !== 'cancelled');
}

function compareMeetings(a: { meetingDate: string; meetingId: string },
  b: { meetingDate: string; meetingId: string }): number {
  // Date is a validated Manila calendar date. UUID orders cross-campus same-day ties.
  if (a.meetingDate !== b.meetingDate) return a.meetingDate < b.meetingDate ? -1 : 1;
  return a.meetingId < b.meetingId ? -1 : a.meetingId > b.meetingId ? 1 : 0;
}

const classificationInputSchema = z.strictObject({
  studentId: uuidSchema, meetingId: uuidSchema, meetingDate: meetingDateSchema,
  history: z.array(historyEntrySchema), historyComplete: z.boolean(),
});

/** Caller supplies valid target meeting and history across all relevant campuses. */
export function classifyAttendance(input: unknown): {
  classification: AttendanceClassification; provisional: boolean;
} {
  const target = classificationInputSchema.parse(input);
  const previous = canonicalHistory(target.history).some((row) =>
    row.studentId === target.studentId && row.meetingId !== target.meetingId &&
    compareMeetings(row, target) < 0);
  return { classification: previous ? 'returning' : 'first_time', provisional: !target.historyComplete };
}

/** Recompute only from a complete canonical history, after corrections are applied. */
export function recalculateAttendanceClassifications(input: unknown): Array<{
  meetingId: string; studentId: string; classification: AttendanceClassification;
}> {
  const history = canonicalHistory(input).sort(compareMeetings);
  const seen = new Set<string>();
  return history.map((row) => {
    const classification = seen.has(row.studentId) ? 'returning' : 'first_time';
    seen.add(row.studentId);
    return { meetingId: row.meetingId, studentId: row.studentId, classification };
  });
}

const summaryRowSchema = z.strictObject({
  meetingId: uuidSchema, studentId: uuidSchema, meetingStatus: meetingStatusSchema,
  voidedAt: instantSchema.nullable(),
  studentClassificationSnapshot: studentClassificationSchema,
  attendanceClassification: attendanceClassificationSchema,
});
export type SummaryRow = z.infer<typeof summaryRowSchema>;
export interface AttendanceSummary {
  totalGathered: number;
  uniqueStudents: number;
  studentSaints: number;
  gospelFriends: number;
  newOnes: number;
  returningOnes: number;
  newStudentSaints: number;
  returningStudentSaints: number;
  newGospelFriends: number;
  returningGospelFriends: number;
}

/** Uses historical snapshots and canonical classifications, never current student membership. */
export function summarizeAttendance(input: unknown): AttendanceSummary {
  const rows = z.array(summaryRowSchema).parse(input);
  const unique = new Map<string, SummaryRow>();
  for (const row of rows) {
    const key = `${row.meetingId}/${row.studentId}`;
    const previous = unique.get(key);
    if (previous && (previous.meetingStatus !== row.meetingStatus || previous.voidedAt !== row.voidedAt ||
      previous.studentClassificationSnapshot !== row.studentClassificationSnapshot ||
      previous.attendanceClassification !== row.attendanceClassification)) {
      throw new Error('Conflicting canonical attendance requires reconciliation.');
    }
    unique.set(key, row);
  }
  const summary: AttendanceSummary = {
    totalGathered: 0, uniqueStudents: 0, studentSaints: 0, gospelFriends: 0,
    newOnes: 0, returningOnes: 0, newStudentSaints: 0, returningStudentSaints: 0,
    newGospelFriends: 0, returningGospelFriends: 0,
  };
  const students = new Set<string>();
  for (const row of unique.values()) {
    if (row.voidedAt !== null || row.meetingStatus === 'cancelled') continue;
    summary.totalGathered += 1;
    students.add(row.studentId);
    const saint = row.studentClassificationSnapshot === 'student_saint';
    const first = row.attendanceClassification === 'first_time';
    summary[saint ? 'studentSaints' : 'gospelFriends'] += 1;
    summary[first ? 'newOnes' : 'returningOnes'] += 1;
    if (saint) summary[first ? 'newStudentSaints' : 'returningStudentSaints'] += 1;
    else summary[first ? 'newGospelFriends' : 'returningGospelFriends'] += 1;
  }
  summary.uniqueStudents = students.size;
  return summary;
}
