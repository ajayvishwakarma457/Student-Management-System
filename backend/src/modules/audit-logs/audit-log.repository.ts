import { Types, type ClientSession } from 'mongoose';
import { AuditLog } from './audit-log.model.js';
import type { AuditEvent, AuditListQuery, AuditSummaryQuery } from './audit-log.types.js';
import { resolveRange } from './audit-log.validation.js';
const projection = { _id: 1, actorId: 1, actorRole: 1, action: 1, resourceType: 1, resourceId: 1, outcome: 1, severity: 1, requestId: 1, reasonCode: 1, 'metadata.previousStatus': 1, 'metadata.newStatus': 1, 'metadata.changedFields': 1, createdAt: 1 } as const;
function buildFilter(query: AuditSummaryQuery) {
  const { start, end } = resolveRange(query);
  return { createdAt: { $gte: start, $lt: end }, ...(query.actorId ? { actorId: new Types.ObjectId(query.actorId) } : {}), ...(query.actorRole ? { actorRole: query.actorRole } : {}), ...(query.action ? { action: query.action } : {}), ...(query.resourceType ? { resourceType: query.resourceType } : {}), ...(query.resourceId ? { resourceId: query.resourceId } : {}), ...(query.outcome ? { outcome: query.outcome } : {}), ...(query.severity ? { severity: query.severity } : {}), ...(query.requestId ? { requestId: query.requestId } : {}) };
}
export const auditLogRepository = {
  async insert(event: AuditEvent, session?: ClientSession) {
    const record = new AuditLog(event);
    await record.save(session ? { session } : {});
    return record._id.toString();
  },
  async findAll(query: AuditListQuery) {
    const filter = buildFilter(query);
    const direction: 1 | -1 = query.sortOrder === 'asc' ? 1 : -1;
    const [logs, total] = await Promise.all([
      AuditLog.find(filter, projection).sort({ createdAt: direction, _id: direction }).skip((query.page - 1) * query.limit).limit(query.limit).maxTimeMS(5000).lean().exec(),
      AuditLog.countDocuments(filter).maxTimeMS(5000).exec(),
    ]);
    return { logs, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit), hasNextPage: query.page * query.limit < total, hasPreviousPage: query.page > 1 } };
  },
  async findById(id: string) {
    return AuditLog.findById(id, projection).maxTimeMS(5000).lean().exec();
  },
  async summarize(query: AuditSummaryQuery) {
    type Count = { _id: string | null; count: number };
    type Summary = { total: { count: number }[]; outcome: Count[]; severity: Count[]; role: Count[] };
    const [row] = await AuditLog.aggregate<Summary>([
      { $match: buildFilter(query) },
      { $facet: { total: [{ $count: 'count' }], outcome: [{ $group: { _id: '$outcome', count: { $sum: 1 } } }], severity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }], role: [{ $group: { _id: '$actorRole', count: { $sum: 1 } } }] } },
    ]).option({ maxTimeMS: 5000 }).exec();
    const counts = (rows: Count[], keys: string[]) => Object.fromEntries(keys.map(key => [key, rows.find(r => (r._id ?? 'UNKNOWN') === key)?.count ?? 0]));
    return { totalEvents: row?.total[0]?.count ?? 0, byOutcome: counts(row?.outcome ?? [], ['SUCCESS','FAILURE']), bySeverity: counts(row?.severity ?? [], ['INFO','WARNING','HIGH','CRITICAL']), byActorRole: counts(row?.role ?? [], ['ADMIN','TEACHER','STUDENT','UNKNOWN']) };
  },
};
