import { permissions } from '../constants/domain';
import type { Permission, Role } from '../types';
import { authorizationContextSchema, uuidSchema } from '../validation/schemas';

const servingOnePermissions: readonly Permission[] = [
  'view_students', 'register_student', 'record_attendance', 'view_meeting_records',
  'generate_qr_stickers', 'synchronize', 'create_meeting', 'edit_student', 'generate_reports',
];
const permissionsByRole: Record<Role, readonly Permission[]> = {
  super_admin: permissions, volunteer: servingOnePermissions,
};
const globalPermissions: readonly Permission[] = [
  'manage_campuses', 'manage_serving_ones', 'view_audit_logs', 'manage_settings',
];

/** Pure policy only: trusted auth/profile/device evidence must come from the server. */
export function canPerform(context: unknown, permission: Permission, campusId?: string): boolean {
  const result = authorizationContextSchema.safeParse(context);
  if (!result.success) return false;
  const actor = result.data;
  if (!actor.active || !actor.deviceAuthorized || actor.role !== actor.claimRole ||
    actor.authorizationVersion !== actor.claimVersion) return false;
  if (!permissionsByRole[actor.role].includes(permission)) return false;
  if (globalPermissions.includes(permission)) return actor.role === 'super_admin';
  const campus = uuidSchema.safeParse(campusId);
  if (!campus.success) return false;
  return actor.role === 'super_admin' || actor.campusIds.includes(campus.data);
}
