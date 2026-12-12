import { z } from 'zod';
import { UserRole } from '../../constants/roles.js';
import { AuditAction, AuditSeverity, AuditOutcome, AuditResource } from '../../constants/audit-events.js';
const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/);
export const auditEventSchema = z.object({
  actorId: objectId.nullable().default(null),
  actorRole: z.enum(UserRole).nullable().default(null),
  action: z.enum(AuditAction),
  resourceType: z.enum(AuditResource),
  resourceId: objectId.nullable().default(null),
  outcome: z.enum(AuditOutcome),
  severity: z.enum(AuditSeverity),
  requestId: z.string().uuid().nullable().default(null),
  reasonCode: z.enum(['INVALID_CREDENTIALS','INACTIVE_ACCOUNT','INVALID_TOKEN','TOKEN_REUSE','MISSING_TOKEN','ROLE_DENIED','OWNERSHIP_DENIED','SCOPE_NOT_FOUND','RATE_LIMIT','SESSION_INVALIDATED','NO_CHANGE','OPERATION_REJECTED']).optional(),
  metadata: z.object({ previousStatus: z.boolean().optional(), newStatus: z.boolean().optional(), changedFields: z.array(z.enum(['name', 'email', 'firstName', 'lastName', 'phone', 'admissionDate', 'status', 'dateOfBirth', 'gender', 'guardianName', 'guardianPhone', 'profileImage', 'address', 'qualification', 'specialization', 'description', 'teacherId', 'durationInMonths', 'credits', 'remarks', 'examDate', 'totalMarks', 'passingMarks', 'obtainedMarks', 'grade'])).max(25).optional() }).strict().optional(),
}).strict().refine(v => (v.actorId === null) === (v.actorRole === null), 'Actor identity and role must be provided together');
export type AuditEventInput = z.input<typeof auditEventSchema>;
export type AuditEvent = z.output<typeof auditEventSchema>;


import type { auditListSchema, auditSummarySchema } from './audit-log.validation.js';
export type AuditListQuery = z.infer<typeof auditListSchema>;
export type AuditSummaryQuery = z.infer<typeof auditSummarySchema>;
