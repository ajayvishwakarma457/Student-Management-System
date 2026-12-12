import mongoose, { type ClientSession } from 'mongoose';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import type { AuthUser } from '../auth/auth.types.js';
import { UserRole } from '../../constants/roles.js';
import { subjectRepository } from './subject.repository.js';

import { Course } from '../courses/course.model.js';

import { CourseStatus } from '../courses/course.types.js';

import { Attendance } from '../attendance/attendance.model.js';

import { Exam } from '../exams/exam.model.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateSubjectInput,
  UpdateSubjectInput,
  SubjectQueryInput,
} from './subject.validation.js';

export type SubjectAuditContext = { actor: AuthUser; requestId: string | null };
type SubjectAction = 'SUBJECT_CREATED' | 'SUBJECT_UPDATED' | 'SUBJECT_DELETED';
const fields = ['name', 'description', 'credits'] as const;
async function mutate<T>(ctx: SubjectAuditContext, action: SubjectAction, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (error) {
    if (error instanceof ApiError && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'SUBJECT', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: SubjectAuditContext, action: SubjectAction, id: string, session: ClientSession, metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'SUBJECT', resourceId: id, outcome: 'SUCCESS', severity: action === 'SUBJECT_DELETED' ? 'HIGH' : 'INFO', ...(metadata ? { metadata } : {}) }, session);
}

// Validate course relationship
const validateCourse = async (
  courseId: string, session: ClientSession
): Promise<void> => {
  const course =
    await Course.findById(courseId).session(session).select('status').lean().exec();

  if (!course) {
    throw new ApiError(
      404,
      'Course not found'
    );
  }

  if (course.status !== CourseStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot create subject in an inactive course'
    );
  }
};

export const subjectService = {
  // Create subject
  async createSubject(data: CreateSubjectInput, ctx: SubjectAuditContext) {
    return mutate(ctx, 'SUBJECT_CREATED', null, async session => {
    // Validate course relationship
    await validateCourse(data.courseId, session);

    // Check duplicate subject code within course
    const existingSubject =
      await subjectRepository.findByCourseAndCode(
        data.courseId,
        data.subjectCode, session
      );

    if (existingSubject) {
      throw new ApiError(
        409,
        'Subject code already exists in this course'
      );
    }

    const created = await subjectRepository.create(data, session);
    await record(ctx, 'SUBJECT_CREATED', created._id.toString(), session);
    return created;
    });
  },

  // Get all subjects
  async getAllSubjects(query: SubjectQueryInput) {
    return subjectRepository.findAll(query);
  },

  // Get subject by ID
  async getSubjectById(id: string) {
    const subject =
      await subjectRepository.findById(id);

    if (!subject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    return subject;
  },

  // Update subject
  async updateSubject(
    id: string,
    data: UpdateSubjectInput, ctx: SubjectAuditContext
  ) {
    return mutate(ctx, 'SUBJECT_UPDATED', id, async session => {
    const subject =
      await subjectRepository.findById(id, session);

    if (!subject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    const changedFields = fields.filter(field => data[field] !== undefined && data[field] !== subject[field]);
    if (!changedFields.length) return subject;
    const updatedSubject =
      await subjectRepository.updateById(
        id,
        data, session
      );

    if (!updatedSubject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    await record(ctx, 'SUBJECT_UPDATED', id, session, { changedFields });
    return updatedSubject;
    });
  },

  // Delete subject
  async deleteSubject(id: string, ctx: SubjectAuditContext) {
    return mutate(ctx, 'SUBJECT_DELETED', id, async session => {
    const subject =
      await subjectRepository.findById(id, session);

    if (!subject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    // Check dependent records
    const attendance = await Attendance.exists({ subjectId: id }).session(session);
    const exam = await Exam.exists({ subjectId: id }).session(session);

    if (attendance) {
      throw new ApiError(
        409,
        'Cannot delete subject with attendance records'
      );
    }

    if (exam) {
      throw new ApiError(
        409,
        'Cannot delete subject with assigned exams'
      );
    }

    const deletedSubject =
      await subjectRepository.deleteById(id, session);

    if (!deletedSubject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    await record(ctx, 'SUBJECT_DELETED', id, session);
    return deletedSubject;
    });
  },
};
