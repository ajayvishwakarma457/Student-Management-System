import type { Request } from 'express';
import { ApiError } from './api-error.js';
import { auditLogService } from '../modules/audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../modules/audit-logs/audit-log.types.js';
import { logger } from '../config/logger.js';

export class ScopeDeniedError extends ApiError {
  constructor(public readonly confirmed = false) {
    super(404, 'Resource not found');
  }
}

// Fixed per-process budget; no unbounded per-client map or pending queue.
let windowStart = Date.now();
let admitted = 0;
let pending = 0;
let dropped = 0;
export function auditRejection(req: Request, event: Pick<AuditEventInput, 'action' | 'resourceType' | 'severity' | 'reasonCode'>): void {
  const now = Date.now();
  if (now - windowStart >= 60000) {
    if (dropped) logger.warn({ event: 'AUDIT_REJECTIONS_DROPPED', count: dropped }, 'Audit budget exceeded');
    windowStart = now; admitted = 0; dropped = 0;
  }
  if (admitted >= 120 || pending >= 8) {
    dropped++;
    if (dropped === 1) logger.warn({ event: 'AUDIT_REJECTIONS_DROPPED' }, 'Audit budget exceeded');
    return;
  }
  admitted++; pending++;
  const id = req.id;
  const requestId = typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ? id : null;
  void auditLogService.recordBestEffort({ ...event, outcome: 'FAILURE', requestId,
    actorId: req.user?.id ?? null, actorRole: req.user?.role ?? null,
  }).catch(() => { logger.error({ event: 'AUDIT_WRITE_FAILED' }, 'Audit rejection write failed'); }).finally(() => { pending--; });
}
