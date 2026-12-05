import { qrContract } from '../constants/domain';
import { qrPayloadSchema, qrTokenSchema } from '../validation/schemas';

/** A shape-valid identifier, not proof that a student/token exists or is active. */
export function parseQrPayload(input: unknown): { token: string } | null {
  const result = qrPayloadSchema.safeParse(input);
  return result.success ? { token: result.data.slice(qrContract.prefix.length) } : null;
}

/** Reprinting formats the existing token; it never generates or rotates one. */
export function formatQrPayload(existingToken: string): string {
  return `${qrContract.prefix}${qrTokenSchema.parse(existingToken)}`;
}
