import type { ClientSession } from 'mongoose';
import { AuditLog } from './audit-log.model.js';
import type { AuditEvent } from './audit-log.types.js';
export const auditLogRepository = {
  async insert(event: AuditEvent, session?: ClientSession) {
    const record = new AuditLog(event);
    await record.save(session ? { session } : {});
    return record._id.toString();
  },
};
