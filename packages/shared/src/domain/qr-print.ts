import { z } from 'zod';
import { qrTokenSchema, reasonSchema, studentRegistrationSchema, uuidSchema } from '../validation/schemas';

export const qrPrintRecordSchema = z.strictObject({ id: uuidSchema, fullName: studentRegistrationSchema.shape.fullName,
  qrToken: qrTokenSchema, version: z.number().int().positive() });
export type QrPrintRecord = z.infer<typeof qrPrintRecordSchema>;
export const qrBatchInputSchema = z.strictObject({ campusId: uuidSchema, studentIds: z.array(uuidSchema).min(1).max(100)
  .refine(ids => new Set(ids).size === ids.length, 'Duplicate identifiers.') });
export const qrBatchSchema = z.strictObject({ records: z.array(qrPrintRecordSchema).max(100) });
export const replaceQrSchema = z.strictObject({ operationId: uuidSchema, campusId: uuidSchema, studentId: uuidSchema,
  expectedVersion: z.number().int().positive(), reason: reasonSchema });
export type ReplaceQrCommand = z.infer<typeof replaceQrSchema>;
export const qrReplacementResultSchema = z.strictObject({ replaced: z.literal(true) });

/** Encoding only: caller must obtain exactly 32 bytes from the platform CSPRNG. */
export function encodeQrRandomBytes(bytes: Uint8Array): string {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 32) throw new Error('32 random bytes required.');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let result = ''; let bits = 0; let value = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 6) { bits -= 6; result += alphabet[(value >>> bits) & 63]; }
  }
  if (bits) result += alphabet[(value << (6 - bits)) & 63];
  return qrTokenSchema.parse(result);
}
export const qrPrintCopy = {
  title: 'QR Stickers', choose: 'Select for QR stickers', selected: 'Selected for QR stickers',
  prepare: 'Prepare selected QR stickers', preview: 'Sticker preview',
  defaultSize: '25 × 30 mm', alternativeSize: '30 × 35 mm',
  print: 'Print / save PDF', png: 'Download PNG', share: 'Share PNG', pdf: 'Share PDF',
  note: 'Print on A4 at 100% / actual size. Disable headers and footers. Check a physical sample before bulk use.',
  offline: 'Offline print records may be outdated. Reconnect and refresh before reprinting a replaced code.',
  provisional: 'Saved registration: this code is provisional until the server accepts the registration.',
  legacy: 'This saved registration needs online submission and QR refresh before it can be printed.',
  local: 'Prepare saved registration QR', cached: 'Use cached QR stickers', refresh: 'Refresh QR stickers online',
  nextCached: 'Next cached page', cacheHint: 'Cached records are shown 100 at a time. Loading another page clears the print selection.',
  empty: 'Select students from the search results first. Selection is limited to 100 students in one campus.',
  clear: 'Clear selection', replace: 'Replace compromised QR', replaceConfirm: 'Confirm token replacement',
  replaceNote: 'Replacement invalidates the old code online. Offline devices need refreshed records. Reprints keep the same code.',
  reason: 'Reason for replacement', replacing: 'Replacing QR code…', replaced: 'QR token replaced. Refresh print records before printing.',
  error: 'QR stickers could not be prepared. Check access, connectivity and the selected records, then retry.',
  longName: 'A name does not fit safely at 6–7 pt. Try the larger sticker. Names are never truncated and the QR area is never reduced.',
  ready: 'Preview ready', waiting: 'Preparing print layout…', limited: 'Select one sticker to export an individual PNG.',
  unavailable: 'File sharing is unavailable on this device.',
} as const;
