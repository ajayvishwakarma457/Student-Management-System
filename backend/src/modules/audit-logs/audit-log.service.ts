import type { ClientSession } from 'mongoose';
import { logger } from '../../config/logger.js';
import { auditEventSchema, type AuditEventInput } from './audit-log.types.js';
import { auditLogRepository } from './audit-log.repository.js';
import { ApiError } from '../../utils/api-error.js';
import type { AuditListQuery, AuditSummaryQuery } from './audit-log.types.js';
export const auditLogService = {
  // Propagate failures: callers can roll back critical business mutations.
  async record(input: AuditEventInput, session?: ClientSession): Promise<string> {
    const event = auditEventSchema.parse(input);
    return auditLogRepository.insert(event, session);
  },
  // Call only outside transactions, for events where availability takes priority.
  async recordBestEffort(input: AuditEventInput): Promise<boolean> {
    try {
      await this.record(input);
      return true;
    } catch {
      logger.error({ event: 'AUDIT_WRITE_FAILED' }, 'Security audit record could not be persisted');
      return false;
    }
  },
  getLogs(query: AuditListQuery) { return auditLogRepository.findAll(query); },
  getSummary(query: AuditSummaryQuery) { return auditLogRepository.summarize(query); },
  async getLog(id: string) {
    const log = await auditLogRepository.findById(id);
    if (!log) throw new ApiError(404, 'Audit record not found');
    return log;
  },
};
