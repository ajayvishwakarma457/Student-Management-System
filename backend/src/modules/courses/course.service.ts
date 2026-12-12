import mongoose, { type ClientSession } from 'mongoose';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import type { AuthUser } from '../auth/auth.types.js';
import { UserRole } from '../../constants/roles.js';
import { courseRepository } from './course.repository.js';

import { Teacher } from '../teachers/teacher.model.js';

import { TeacherStatus } from '../teachers/teacher.types.js';

import { Subject } from '../subjects/subject.model.js';

import { Enrollment } from '../enrollments/enrollment.model.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateCourseInput,
  UpdateCourseInput,
  CourseQueryInput,
} from './course.validation.js';

// Validate assigned teacher
const validateTeacher = async (
  teacherId: string, session: ClientSession
): Promise<void> => {
  const teacher =
    await Teacher.findById(teacherId).select('status').session(session).lean().exec();

  if (!teacher) {
    throw new ApiError(
      404,
      'Teacher not found'
    );
  }

  if (teacher.status !== TeacherStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot assign course to an inactive teacher'
    );
  }
};

export type CourseAuditContext = { actor: AuthUser; requestId: string | null };
const fields = ['name', 'description', 'teacherId', 'durationInMonths', 'status'] as const;
type CourseAction = 'COURSE_CREATED' | 'COURSE_UPDATED' | 'COURSE_DELETED';
async function mutate<T>(ctx: CourseAuditContext, action: CourseAction, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (error) {
    if (error instanceof ApiError && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'COURSE', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: CourseAuditContext, action: CourseAction, id: string, session: ClientSession, metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'COURSE', resourceId: id, outcome: 'SUCCESS', severity: action === 'COURSE_DELETED' ? 'HIGH' : 'INFO', ...(metadata ? { metadata } : {}) }, session);
}

export const courseService = {
  // Create course
  async createCourse(data: CreateCourseInput, ctx: CourseAuditContext) {
    return mutate(ctx, 'COURSE_CREATED', null, async session => {
    const existingCourse =
      await courseRepository.findByCourseCode(
        data.courseCode, session
      );

    if (existingCourse) {
      throw new ApiError(
        409,
        'Course code already exists'
      );
    }

    // Validate teacher relationship
    await validateTeacher(data.teacherId, session);

    const created = await courseRepository.create(data, session);
    await record(ctx, 'COURSE_CREATED', created._id.toString(), session);
    return created;
    });
  },

  // Get all courses
  async getAllCourses(query: CourseQueryInput) {
    return courseRepository.findAll(query);
  },

  // Get course by ID
  async getCourseById(id: string) {
    const course =
      await courseRepository.findById(id);

    if (!course) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    return course;
  },

  // Update course
  async updateCourse(
    id: string,
    data: UpdateCourseInput, ctx: CourseAuditContext
  ) {
    return mutate(ctx, 'COURSE_UPDATED', id, async session => {
    const course =
      await courseRepository.findById(id, session);

    if (!course) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    // Validate teacher if supplied
    if (data.teacherId) {
      await validateTeacher(data.teacherId, session);
    }

    const raw = await courseRepository.findRawById(id, session);
    if (!raw) throw new ApiError(404, 'Course not found');
    const changedFields = fields.filter(key => data[key] !== undefined && (key === 'teacherId' ? data.teacherId?.toLowerCase() !== raw.teacherId.toString() : data[key] !== raw[key]));
    if (!changedFields.length) return course;
    const updatedCourse =
      await courseRepository.updateById(
        id,
        data, session
      );

    if (!updatedCourse) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    await record(ctx, 'COURSE_UPDATED', updatedCourse._id.toString(), session, { changedFields });
    return updatedCourse;
    });
  },

  // Delete course
  async deleteCourse(id: string, ctx: CourseAuditContext) {
    return mutate(ctx, 'COURSE_DELETED', id, async session => {
    const course =
      await courseRepository.findById(id, session);

    if (!course) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    // Check dependent records
    const subject = await Subject.exists({ courseId: id }).session(session).exec();
    const enrollment = await Enrollment.exists({ courseId: id }).session(session).exec();

    if (subject) {
      throw new ApiError(
        409,
        'Cannot delete course with assigned subjects'
      );
    }

    if (enrollment) {
      throw new ApiError(
        409,
        'Cannot delete course with student enrollments'
      );
    }

    const deletedCourse =
      await courseRepository.deleteById(id, session);

    if (!deletedCourse) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    await record(ctx, 'COURSE_DELETED', deletedCourse._id.toString(), session);
    return deletedCourse;
    });
  },
};