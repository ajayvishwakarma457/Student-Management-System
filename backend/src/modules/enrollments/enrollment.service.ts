import mongoose, { type ClientSession } from 'mongoose';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import type { AuthUser } from '../auth/auth.types.js';
import { UserRole } from '../../constants/roles.js';
import { enrollmentRepository } from './enrollment.repository.js';

import { studentRepository } from '../students/student.repository.js';
import { courseRepository } from '../courses/course.repository.js';

import { StudentStatus } from '../students/student.types.js';
import { CourseStatus } from '../courses/course.types.js';
import { EnrollmentStatus } from './enrollment.types.js';

import { Student } from '../students/student.model.js';
import { Course } from '../courses/course.model.js';
import { Enrollment } from './enrollment.model.js';
import { Subject } from '../subjects/subject.model.js';
import { Attendance } from '../attendance/attendance.model.js';
import { Exam } from '../exams/exam.model.js';
import { Result } from '../results/result.model.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateEnrollmentInput,
  UpdateEnrollmentInput,
  EnrollmentQueryInput,
} from './enrollment.validation.js';

export type EnrollmentAuditContext = { actor: AuthUser; requestId: string | null };
type EnrollmentAction = 'ENROLLMENT_CREATED' | 'ENROLLMENT_UPDATED' | 'ENROLLMENT_DELETED';
async function mutate<T>(ctx: EnrollmentAuditContext, action: EnrollmentAction, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (error) {
    if (error instanceof ApiError && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'ENROLLMENT', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: EnrollmentAuditContext, action: EnrollmentAction, id: string, session: ClientSession, metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'ENROLLMENT', resourceId: id, outcome: 'SUCCESS', severity: action === 'ENROLLMENT_DELETED' ? 'HIGH' : 'INFO', ...(metadata ? { metadata } : {}) }, session);
}

// Validate student and course eligibility
const validateEligibility = async (
  studentId: string,
  courseId: string, session: ClientSession
): Promise<void> => {
  const student = await Student.findById(studentId).session(session).select("status").lean().exec();
  const course = await Course.findById(courseId).session(session).select("status").lean().exec();

  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  if (student.status !== StudentStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot enroll an inactive student'
    );
  }

  if (course.status !== CourseStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot enroll student in an inactive course'
    );
  }
};

// Check dependent academic records
const validateDeletion = async (
  studentId: string,
  courseId: string, session: ClientSession
): Promise<void> => {
  // Find subjects belonging to this course
  const subjects = await Subject.find({
    courseId,
  })
    .session(session).select('_id')
    .lean()
    .exec();

  const subjectIds = subjects.map(
    (subject) => subject._id
  );

  // Check attendance and retrieve course exams
  const attendance = await Attendance.exists({ studentId, subjectId: { $in: subjectIds } }).session(session).exec();
  const exams = await Exam.find({ subjectId: { $in: subjectIds } }).session(session).select('_id').lean().exec();

  if (attendance) {
    throw new ApiError(
      409,
      'Cannot delete enrollment with attendance records'
    );
  }

  const examIds = exams.map((exam) => exam._id);

  // Check examination results
  const result = await Result.exists({
    studentId,
    examId: { $in: examIds },
  }).session(session).exec();

  if (result) {
    throw new ApiError(
      409,
      'Cannot delete enrollment with examination results'
    );
  }
};

export const enrollmentService = {
  // Create enrollment
  async createEnrollment(
    data: CreateEnrollmentInput, ctx: EnrollmentAuditContext
  ) {
    return mutate(ctx, "ENROLLMENT_CREATED", null, async session => {
    await validateEligibility(
      data.studentId,
      data.courseId, session
    );

    const existingEnrollment =
      await enrollmentRepository.findByStudentAndCourse(
        data.studentId,
        data.courseId, session
      );

    if (existingEnrollment) {
      throw new ApiError(
        409,
        'Student is already enrolled in this course'
      );
    }

    const created = await enrollmentRepository.create(data, session);
    await record(ctx, "ENROLLMENT_CREATED", created._id.toString(), session);
    return created;
    });
  },

  // Get all enrollments
  async getAllEnrollments(
    query: EnrollmentQueryInput
  ) {
    return enrollmentRepository.findAll(query);
  },

  // Get enrollment by ID
  async getEnrollmentById(id: string) {
    const enrollment =
      await enrollmentRepository.findById(id);

    if (!enrollment) {
      throw new ApiError(
        404,
        'Enrollment not found'
      );
    }

    return enrollment;
  },

  // Get enrollments belonging to a student
  async getEnrollmentsByStudent(
    studentId: string,
    query: EnrollmentQueryInput
  ) {
    const student =
      await studentRepository.findById(studentId);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    return enrollmentRepository.findByStudentId(
      studentId,
      query
    );
  },

  // Get enrollments belonging to a course
  async getEnrollmentsByCourse(
    courseId: string,
    query: EnrollmentQueryInput
  ) {
    const course =
      await courseRepository.findById(courseId);

    if (!course) {
      throw new ApiError(404, 'Course not found');
    }

    return enrollmentRepository.findByCourseId(
      courseId,
      query
    );
  },

  // Update enrollment status
  async updateEnrollment(
    id: string,
    data: UpdateEnrollmentInput, ctx: EnrollmentAuditContext
  ) {
    return mutate(ctx, "ENROLLMENT_UPDATED", id, async session => {
    const enrollment =
      await enrollmentRepository.findById(id, session);

    if (!enrollment) {
      throw new ApiError(
        404,
        'Enrollment not found'
      );
    }

    // Repeating the same status is allowed
    if (enrollment.status === data.status) {
      return enrollment;
    }

    // Completed and cancelled are terminal states
    if (
      enrollment.status !== EnrollmentStatus.ACTIVE
    ) {
      throw new ApiError(
        409,
        'Cannot change a terminal enrollment status'
      );
    }

    // Atomic conditional update
    const updatedEnrollment =
      await enrollmentRepository.updateStatus(
        id,
        enrollment.status,
        data.status, session
      );

    if (!updatedEnrollment) {
      const exists =
        await enrollmentRepository.existsById(id, session);

      if (!exists) {
        throw new ApiError(
          404,
          'Enrollment not found'
        );
      }

      throw new ApiError(
        409,
        'Enrollment status changed concurrently'
      );
    }

    await record(ctx, "ENROLLMENT_UPDATED", id, session, { changedFields: ["status"] });
    return updatedEnrollment;
    });
  },

  // Delete enrollment
  async deleteEnrollment(id: string, ctx: EnrollmentAuditContext) {
    return mutate(ctx, "ENROLLMENT_DELETED", id, async session => {
    // Retrieve raw references without population
    const enrollment = await Enrollment.findById(id).session(session)
      .lean()
      .exec();

    if (!enrollment) {
      throw new ApiError(
        404,
        'Enrollment not found'
      );
    }

    // Preserve completed enrollment history
    if (
      enrollment.status === EnrollmentStatus.COMPLETED
    ) {
      throw new ApiError(
        409,
        'Cannot delete a completed enrollment'
      );
    }

    await validateDeletion(
      enrollment.studentId.toString(),
      enrollment.courseId.toString(), session
    );

    // Prevent deletion if status changed concurrently
    const deletedEnrollment =
      await Enrollment.findOneAndDelete({
        _id: id,
        status: enrollment.status,
      }).session(session)
        .lean()
        .exec();

    if (!deletedEnrollment) {
      const exists =
        await enrollmentRepository.existsById(id, session);

      if (!exists) {
        throw new ApiError(
          404,
          'Enrollment not found'
        );
      }

      throw new ApiError(
        409,
        'Enrollment status changed concurrently'
      );
    }

    await record(ctx, "ENROLLMENT_DELETED", id, session);
    return deletedEnrollment;
    });
  },
};