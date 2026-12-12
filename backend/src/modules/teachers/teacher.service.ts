import mongoose, { type ClientSession } from 'mongoose';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import type { AuthUser } from '../auth/auth.types.js';

import { teacherRepository } from './teacher.repository.js';

import { ApiError } from '../../utils/api-error.js';

import { User } from '../users/user.model.js';

import { Course } from '../courses/course.model.js';

import { UserRole } from '../../constants/roles.js';

import type {
  CreateTeacherInput,
  UpdateTeacherInput,
  TeacherQueryInput,
} from './teacher.validation.js';

export type TeacherAuditContext = { actor: AuthUser; requestId: string | null };
const fields = ['firstName', 'lastName', 'email', 'phone', 'qualification', 'specialization', 'status'] as const;
type TeacherAction = 'TEACHER_CREATED' | 'TEACHER_UPDATED' | 'TEACHER_DELETED';
async function mutate<T>(ctx: TeacherAuditContext, action: TeacherAction, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (error) {
    if (error instanceof ApiError && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'TEACHER', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: TeacherAuditContext, action: TeacherAction, id: string, session: ClientSession, metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'TEACHER', resourceId: id, outcome: 'SUCCESS', severity: action === 'TEACHER_DELETED' ? 'HIGH' : 'INFO', ...(metadata ? { metadata } : {}) }, session);
}

export const teacherService = {
  // Create teacher
  async createTeacher(data: CreateTeacherInput, ctx: TeacherAuditContext) {
    return mutate(ctx, 'TEACHER_CREATED', null, async session => {
    // Check duplicate email and teacher code
    const existingEmail = await teacherRepository.findByEmail(data.email, session);
    const existingCode = await teacherRepository.findByTeacherCode(data.teacherCode, session);

    if (existingEmail) {
      throw new ApiError(
        409,
        'Teacher email already exists'
      );
    }

    if (existingCode) {
      throw new ApiError(
        409,
        'Teacher code already exists'
      );
    }

    // Validate optional user account
    if (data.userId) {
      const user = await User.findById(data.userId)
        .session(session)
        .select('role isActive')
        .lean()
        .exec();

      if (!user) {
        throw new ApiError(
          404,
          'User not found'
        );
      }

      if (user.role !== UserRole.TEACHER) {
        throw new ApiError(
          400,
          'User must have TEACHER role'
        );
      }

      if (!user.isActive) {
        throw new ApiError(
          400,
          'User account is inactive'
        );
      }

      // Prevent duplicate user association
      const linkedTeacher =
        await teacherRepository.findByUserId(
          data.userId, session
        );

      if (linkedTeacher) {
        throw new ApiError(
          409,
          'User is already linked to another teacher'
        );
      }
    }

    const created = await teacherRepository.create(data, session);
    await record(ctx, 'TEACHER_CREATED', created._id.toString(), session);
    return created;
    });
  },

  // Get all teachers
  async getAllTeachers(query: TeacherQueryInput) {
    return teacherRepository.findAll(query);
  },

  // Get teacher by ID
  async getTeacherById(id: string) {
    const teacher =
      await teacherRepository.findById(id);

    if (!teacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    return teacher;
  },

  // Update teacher
  async updateTeacher(
    id: string,
    data: UpdateTeacherInput, ctx: TeacherAuditContext
  ) {
    return mutate(ctx, 'TEACHER_UPDATED', id, async session => {
    const teacher =
      await teacherRepository.findById(id, session);

    if (!teacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    // Validate updated email
    if (data.email && data.email !== teacher.email) {
      const existingTeacher =
        await teacherRepository.findByEmail(
          data.email, session
        );

      if (
        existingTeacher &&
        existingTeacher._id.toString() !==
          teacher._id.toString()
      ) {
        throw new ApiError(
          409,
          'Teacher email already exists'
        );
      }
    }

    const changedFields = fields.filter(key => data[key] !== undefined && data[key] !== teacher[key]);
    if (!changedFields.length) return teacher;
    const updatedTeacher =
      await teacherRepository.updateById(
        id,
        data, session
      );

    if (!updatedTeacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    await record(ctx, 'TEACHER_UPDATED', updatedTeacher._id.toString(), session, { changedFields });
    return updatedTeacher;
    });
  },

  // Delete teacher
  async deleteTeacher(id: string, ctx: TeacherAuditContext) {
    return mutate(ctx, 'TEACHER_DELETED', id, async session => {
    const teacher =
      await teacherRepository.findById(id, session);

    if (!teacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    // Check assigned courses
    const assignedCourse = await Course.exists({
      teacherId: id,
    }).session(session).exec();

    if (assignedCourse) {
      throw new ApiError(
        409,
        'Cannot delete teacher with assigned courses'
      );
    }

    const deletedTeacher =
      await teacherRepository.deleteById(id, session);

    if (!deletedTeacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    await record(ctx, 'TEACHER_DELETED', deletedTeacher._id.toString(), session);
    return deletedTeacher;
    });
  },
};
