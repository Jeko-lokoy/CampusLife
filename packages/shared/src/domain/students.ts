import { z } from 'zod';
import type { StudentRegistration } from '../types';
import { studentRegistrationSchema, uuidSchema } from '../validation/schemas';

export function normalizeStudentName(name: string): string {
  return z.string().max(400).parse(studentRegistrationSchema.shape.fullName.parse(name)
    .normalize('NFKC').replace(/\s+/gu, ' ').toLowerCase());
}

/** A warning list, never a merge or an assertion that two people are identical. */
export function findPossibleDuplicateStudents(candidate: StudentRegistration,
  existing: ReadonlyArray<Pick<StudentRegistration, 'id' | 'campusId' | 'fullName'>>): string[] {
  const student = studentRegistrationSchema.parse(candidate);
  const rows = z.array(z.object({
    id: uuidSchema, campusId: uuidSchema, fullName: studentRegistrationSchema.shape.fullName,
  })).parse(existing);
  const name = normalizeStudentName(student.fullName);
  return [...new Set(rows.filter((row) => row.id !== student.id && row.campusId === student.campusId &&
    normalizeStudentName(row.fullName) === name).map((row) => row.id))];
}
