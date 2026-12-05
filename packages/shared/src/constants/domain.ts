export const roles = ['super_admin', 'volunteer'] as const;
export const studentClassifications = ['student_saint', 'gospel_friend'] as const;
export const attendanceClassifications = ['first_time', 'returning'] as const;
export const meetingStatuses = ['open', 'closed', 'cancelled'] as const;
export const meetingTimeZone = 'Asia/Manila';

// Versioned wire contract: 32 random bytes encoded as unpadded base64url.
// Validation establishes shape only, never cryptographic randomness or identity.
export const qrContract = { prefix: 'CL1:', randomBytes: 32 } as const;
export const stickerSpecifications = {
  default: { widthMm: 25, heightMm: 30, qrAreaMm: 25 },
  alternative: { widthMm: 30, heightMm: 35, qrAreaMm: 30 },
  minimumQuietZoneModules: 4,
  nameFontPt: { min: 6, max: 7 },
} as const;

export const permissions = [
  'view_students', 'register_student', 'edit_student', 'archive_student',
  'change_student_classification', 'create_meeting', 'start_meeting', 'close_meeting',
  'record_attendance', 'correct_attendance', 'view_meeting_records',
  'generate_qr_stickers', 'replace_qr_token', 'generate_reports',
  'coordinate_serving_ones', 'synchronize', 'manage_campuses',
  'manage_serving_ones', 'view_audit_logs', 'manage_settings',
] as const;
