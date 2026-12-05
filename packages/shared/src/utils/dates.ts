import { meetingTimeZone } from '../constants/domain';
import { instantSchema } from '../validation/schemas';

/** Explicit timezone; never uses the scanning device's local calendar date. */
export function toManilaMeetingDate(instant: string): string {
  const value = instantSchema.parse(instant);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: meetingTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value));
  const read = (type: Intl.DateTimeFormatPartTypes) => {
    const result = parts.find((part) => part.type === type)?.value;
    if (!result) throw new Error('Calendar date formatting is unavailable.');
    return result;
  };
  return `${read('year')}-${read('month')}-${read('day')}`;
}
