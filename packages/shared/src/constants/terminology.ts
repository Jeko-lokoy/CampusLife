import type { BrotherSister, AttendanceClassification, Role, StudentClassification } from '../types';

export const terminology = {
  appName: 'CampusLife', tagline: 'Gathering together in life.', greeting: 'Grace to you!',
  volunteer: 'Serving One', volunteers: 'Serving Ones',
  superAdmin: 'Administrator', student_saint: 'Student Saint', gospel_friend: 'Gospel Friend',
  first_time: 'New One', returning: 'Returning One', totalAttendance: 'Total Gathered',
  meeting: 'Campus Meeting', attendanceHistory: 'Meeting Records', students: 'Campus Students',
  registerStudent: 'Add a Student', createMeeting: 'Start a Campus Meeting',
  endMeeting: 'Close Meeting Attendance', userManagement: 'Serving Ones',
  reports: 'Meeting Reports', followUp: 'Shepherding', qrSticker: 'QR Sticker',
  studentSaints: 'Student Saints', gospelFriends: 'Gospel Friends',
  newOnes: 'New Ones', returningOnes: 'Returning Ones',
  newStudentSaints: 'New Student Saints', returningStudentSaints: 'Returning Student Saints',
  newGospelFriends: 'New Gospel Friends', returningGospelFriends: 'Returning Gospel Friends',
  uniqueStudents: 'Unique Students', attendanceEntries: 'Attendance Entries',
  present: 'Present', open: 'Open', closed: 'Closed', cancelled: 'Cancelled',
  provisional: 'Provisional', qrStickers: 'QR Stickers',
  greetingBrother: 'Grace to you, Brother!', greetingSister: 'Grace to you, Sister!',
  farewell: 'Grace be with you.',
} as const;

export const roleLabels = {
  super_admin: terminology.superAdmin,
  volunteer: terminology.volunteer,
} as const satisfies Record<Role, string>;
export const brotherSisterLabels = {
  brother: 'Brother', sister: 'Sister', unspecified: 'Unspecified',
} as const satisfies Record<BrotherSister | 'unspecified', string>;
export const studentClassificationLabels = {
  student_saint: terminology.student_saint, gospel_friend: terminology.gospel_friend,
} as const satisfies Record<StudentClassification, string>;
export const attendanceClassificationLabels = {
  first_time: terminology.first_time, returning: terminology.returning,
} as const satisfies Record<AttendanceClassification, string>;

/** Accept only an explicitly known preference, never a name-derived guess. */
export function getGreeting(preferredAddress?: 'brother' | 'sister'): string {
  if (preferredAddress === 'brother') return terminology.greetingBrother;
  if (preferredAddress === 'sister') return terminology.greetingSister;
  return terminology.greeting;
}
