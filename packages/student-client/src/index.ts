import { historyPageSchema, historyQuerySchema, studentCommandResultSchema, studentCommandSchema,
  studentPageSchema, studentQuerySchema, type StudentCommand, type StudentQuery } from '@campuslife/shared';
import type { SessionClient } from '@campuslife/auth-client';
import { qrBatchInputSchema, qrBatchSchema, qrReplacementResultSchema, replaceQrSchema, type ReplaceQrCommand } from '@campuslife/shared';
export * from './registration-queue';

export class StudentApi {
  private readonly session: SessionClient;
  constructor(session: SessionClient) { this.session = session; }
  async qrBatch(campusId: string, studentIds: string[]) {
    return qrBatchSchema.parse(await this.session.authorizedCall('getQrBatchCall', qrBatchInputSchema.parse({ campusId, studentIds })));
  }
  async replaceQr(command: ReplaceQrCommand) {
    qrReplacementResultSchema.parse(await this.session.authorizedCall('replaceQrCall', replaceQrSchema.parse(command)));
  }
  async list(query: StudentQuery) {
    return studentPageSchema.parse(await this.session.authorizedCall('listStudentsCall', studentQuerySchema.parse(query)));
  }
  async command(command: StudentCommand) {
    return studentCommandResultSchema.parse(await this.session.authorizedCall('studentCommandCall', studentCommandSchema.parse(command)));
  }
  async history(campusId: string, studentId: string, before?: { version: number; id: string }) {
    return historyPageSchema.parse(await this.session.authorizedCall('classificationHistoryCall', historyQuerySchema.parse({ campusId, studentId, before })));
  }
}
