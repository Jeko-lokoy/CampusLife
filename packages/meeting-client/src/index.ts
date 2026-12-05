import { meetingCommandSchema, meetingPageSchema, meetingQuerySchema, meetingResolvedSchema, meetingResultSchema,
  formatMeetingSetup, parseMeetingSetup, type MeetingCommand, type MeetingQuery } from '@campuslife/shared';
import type { SessionClient } from '@campuslife/auth-client';
import qrcode from 'qrcode-generator';
export * from './store';
export class MeetingApi {
  private readonly session: SessionClient;
  constructor(session: SessionClient) { this.session = session; }
  async command(command: MeetingCommand) { return meetingResultSchema.parse(await this.session.authorizedCall('meetingCommandCall',meetingCommandSchema.parse(command))); }
  async list(query: MeetingQuery) { return meetingPageSchema.parse(await this.session.authorizedCall('listMeetingsCall',meetingQuerySchema.parse(query))); }
  async resolve(campusId: string,date: string) { return meetingResolvedSchema.parse(await this.session.authorizedCall('resolveMeetingCall',{campusId,date})); }
}
export function meetingSetupMatrix(code: string): boolean[][] {
  const value = parseMeetingSetup(code); if (!value) throw Error('Invalid setup.');
  const symbol = qrcode(0,'M');symbol.addData(formatMeetingSetup(value),'Byte');symbol.make();
  return Array.from({length:symbol.getModuleCount()},(_,row)=>Array.from({length:symbol.getModuleCount()},(_,col)=>symbol.isDark(row,col)));
}
