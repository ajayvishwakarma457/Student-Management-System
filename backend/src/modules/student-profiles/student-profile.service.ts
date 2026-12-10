import mongoose, { type ClientSession } from 'mongoose';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import type { AuthUser } from '../auth/auth.types.js';
import { UserRole } from '../../constants/roles.js';
import { studentProfileRepository } from './student-profile.repository.js';

import { studentRepository } from '../students/student.repository.js';

import { StudentStatus } from '../students/student.types.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateStudentProfileInput,
  UpdateStudentProfileInput,
  StudentProfileQueryInput,
} from './student-profile.validation.js';

export type ProfileAuditContext = { actor: AuthUser; requestId: string | null };
const fields = ['dateOfBirth', 'gender', 'guardianName', 'guardianPhone', 'profileImage'] as const;
const addressFields = ['street', 'city', 'state', 'country', 'postalCode'] as const;
type ProfileAction = 'STUDENT_PROFILE_CREATED' | 'STUDENT_PROFILE_UPDATED' | 'STUDENT_PROFILE_DELETED';
async function mutate<T>(ctx: ProfileAuditContext, action: ProfileAction, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (error) {
    if (error instanceof ApiError && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'STUDENT_PROFILE', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: ProfileAuditContext, action: ProfileAction, id: string, session: ClientSession, metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'STUDENT_PROFILE', resourceId: id, outcome: 'SUCCESS', severity: action === 'STUDENT_PROFILE_DELETED' ? 'HIGH' : 'INFO', ...(metadata ? { metadata } : {}) }, session);
}

export const studentProfileService = {
  // Create student profile
  async createProfile(data: CreateStudentProfileInput, ctx: ProfileAuditContext) {
    return mutate(ctx, 'STUDENT_PROFILE_CREATED', null, async session => {
    // Validate student existence
    const student = await studentRepository.findById(
      data.studentId, session
    );

    if (!student) {
      throw new ApiError(
        404,
        'Student not found'
      );
    }

    // Check student status
    if (student.status !== StudentStatus.ACTIVE) {
      throw new ApiError(
        400,
        'Cannot create profile for an inactive student'
      );
    }

    // Check whether profile already exists
    const profileExists =
      await studentProfileRepository.existsByStudentId(
        data.studentId, session
      );

    if (profileExists) {
      throw new ApiError(
        409,
        'Student profile already exists'
      );
    }

    // Create profile
    const profile = await studentProfileRepository.create(data, session);
    await record(ctx, 'STUDENT_PROFILE_CREATED', profile._id.toString(), session);
    return profile;
    });
  },

  // Get all profiles
  async getAllProfiles(query: StudentProfileQueryInput) {
    return studentProfileRepository.findAll(query);
  },

  // Get profile by profile ID
  async getProfileById(id: string) {
    const profile =
      await studentProfileRepository.findById(id);

    if (!profile) {
      throw new ApiError(
        404,
        'Student profile not found'
      );
    }

    return profile;
  },

  // Get profile by student ID
  async getProfileByStudentId(studentId: string) {
    const profile =
      await studentProfileRepository.findByStudentId(
        studentId
      );

    if (!profile) {
      throw new ApiError(
        404,
        'Student profile not found'
      );
    }

    return profile;
  },

  async updateProfile(id: string, data: UpdateStudentProfileInput, ctx: ProfileAuditContext) {
    return mutate(ctx, 'STUDENT_PROFILE_UPDATED', id, async session => {
      const before = await studentProfileRepository.findById(id, session);
      if (!before) throw new ApiError(404, 'Student profile not found');
      const changedFields: NonNullable<NonNullable<AuditEventInput['metadata']>['changedFields']> = [];
      for (const key of fields) {
        const value = data[key];
        if (value !== undefined && (value instanceof Date ? value.getTime() !== before.dateOfBirth?.getTime() : value !== before[key])) changedFields.push(key);
      }
      if (data.address && addressFields.some(key => data.address?.[key] !== undefined && data.address[key] !== before.address?.[key])) changedFields.push('address');
      if (!changedFields.length) return before;
      const profile = await studentProfileRepository.updateById(id, data, session);
      if (!profile) throw new ApiError(404, 'Student profile not found');
      await record(ctx, 'STUDENT_PROFILE_UPDATED', id, session, { changedFields });
      return profile;
    });
  },
  async deleteProfile(id: string, ctx: ProfileAuditContext) {
    return mutate(ctx, 'STUDENT_PROFILE_DELETED', id, async session => {
      const profile = await studentProfileRepository.deleteById(id, session);
      if (!profile) throw new ApiError(404, 'Student profile not found');
      await record(ctx, 'STUDENT_PROFILE_DELETED', id, session);
      return profile;
    });
  },
};
