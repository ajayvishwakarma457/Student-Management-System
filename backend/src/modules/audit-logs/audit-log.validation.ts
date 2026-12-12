import { z } from 'zod';
import { UserRole } from '../../constants/roles.js';
import { AuditAction, AuditSeverity, AuditOutcome, AuditResource } from '../../constants/audit-events.js';
import { ApiError } from '../../utils/api-error.js';
const id = z.string().regex(/^[a-fA-F0-9]{24}$/).transform(v => v.toLowerCase());
const day = z.iso.date();
const filters = z.object({ actorId: id.optional(), actorRole: z.enum(UserRole).optional(), action: z.enum(AuditAction).optional(), resourceType: z.enum(AuditResource).optional(), resourceId: id.optional(), outcome: z.enum(AuditOutcome).optional(), severity: z.enum(AuditSeverity).optional(), requestId: z.string().uuid().optional(), fromDate: day.optional(), toDate: day.optional() }).strict();
const integer = (max: number, fallback: number) => z.string().regex(/^[1-9][0-9]*$/).transform(Number).pipe(z.number().int().min(1).max(max)).default(fallback);
export const auditListSchema = filters.extend({ page: integer(1000, 1), limit: integer(100, 20), sortOrder: z.enum(['asc','desc']).default('desc') });
export const auditSummarySchema = filters;
export const auditIdSchema = z.object({ id }).strict();
export function resolveRange(query: { fromDate?: string; toDate?: string }) {
  const dayMs = 86400000;
  const end = query.toDate ? new Date(Date.parse(query.toDate + 'T00:00:00Z') + dayMs) : new Date();
  const start = query.fromDate ? new Date(query.fromDate + 'T00:00:00Z') : new Date(end.getTime() - 7 * dayMs);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start >= end || end.getTime() - start.getTime() > 90 * dayMs) throw new ApiError(400, 'Invalid audit date range (maximum 90 days)');
  return { start, end };
}
