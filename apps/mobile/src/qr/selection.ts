import type { QrPrintRecord } from '@campuslife/shared';
interface Selection { owner: string; campusId: string; records: QrPrintRecord[]; provisional: boolean; }
let selection: Selection | null = null;
export function setPrintSelection(value: Selection) { selection = value; }
export function printSelection(owner: string, campusId: string): Selection | null {
  return selection?.owner === owner && selection.campusId === campusId ? selection : null;
}
export function clearPrintSelection(owner: string, campusId: string) {
  if (selection?.owner === owner && selection.campusId === campusId) selection = null;
}
