import { Schema, model } from 'mongoose';
import { UserRole } from '../../constants/roles.js';
import { AuditAction, AuditSeverity, AuditOutcome, AuditResource } from '../../constants/audit-events.js';
const schema = new Schema({
  actorId: { type: Schema.Types.ObjectId, default: null, immutable: true },
  actorRole: { type: String, enum: Object.values(UserRole), default: null, immutable: true },
  action: { type: String, enum: Object.values(AuditAction), required: true, immutable: true },
  resourceType: { type: String, enum: AuditResource, required: true, immutable: true },
  resourceId: { type: String, default: null, immutable: true },
  outcome: { type: String, enum: AuditOutcome, required: true, immutable: true },
  severity: { type: String, enum: AuditSeverity, required: true, immutable: true },
  requestId: { type: String, default: null, immutable: true },
  reasonCode: { type: String, immutable: true },
  metadata: { type: new Schema({ previousStatus: Boolean, newStatus: Boolean, changedFields: { type: [String], enum: ['name', 'email', 'firstName', 'lastName', 'phone', 'admissionDate', 'status', 'dateOfBirth', 'gender', 'guardianName', 'guardianPhone', 'profileImage', 'address', 'qualification', 'specialization', 'description', 'teacherId', 'durationInMonths', 'credits', 'remarks', 'examDate', 'totalMarks', 'passingMarks', 'obtainedMarks', 'grade'], default: undefined } }, { _id: false, strict: 'throw' }), immutable: true },
  createdAt: { type: Date, default: Date.now, immutable: true, required: true },
}, { collection: 'audit_logs', versionKey: false, strict: 'throw' });
schema.index({ createdAt: -1, _id: -1 });
schema.index({ actorId: 1, createdAt: -1 });
schema.index({ action: 1, createdAt: -1 });
schema.index({ severity: 1, createdAt: -1 });
schema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });
schema.index({ requestId: 1 });
export const AuditLog = model('AuditLog', schema);

