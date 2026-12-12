import mongoose, { type ClientSession } from 'mongoose';
import { UserRole } from '../../constants/roles.js';
import type { AuthUser } from '../auth/auth.types.js';
import { Teacher } from '../teachers/teacher.model.js';
import { TeacherStatus } from '../teachers/teacher.types.js';
import { ScopeDeniedError } from '../../utils/security-audit.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import { resultRepository } from './result.repository.js';

import { Student } from '../students/student.model.js';
import { Exam } from '../exams/exam.model.js';
import { Subject } from '../subjects/subject.model.js';
import { Course } from '../courses/course.model.js';

import { Enrollment } from '../enrollments/enrollment.model.js';

import { StudentStatus } from '../students/student.types.js';
import { EnrollmentStatus } from '../enrollments/enrollment.types.js';

import { ApiError } from '../../utils/api-error.js';
import { calculateResult } from '../../utils/calculate-result.js';

import type {
  CreateResultInput,
  UpdateResultInput,
  ResultQueryInput,
  ReportCardQueryInput,
} from './result.validation.js';

export type ResultAuditContext = { actor: AuthUser; requestId: string | null };
type ResultAction = 'RESULT_CREATED' | 'RESULT_UPDATED' | 'RESULT_DELETED';
async function mutate<T>(ctx: ResultAuditContext, action: ResultAction, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN && (ctx.actor.role !== UserRole.TEACHER || action === 'RESULT_DELETED')) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try { return await session.withTransaction(() => work(session)); }
  catch (error) {
    if (error instanceof ApiError && !(error instanceof ScopeDeniedError) && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'RESULT', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: ResultAuditContext, action: ResultAction, id: string, session: ClientSession, metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'RESULT', resourceId: id, outcome: 'SUCCESS', severity: action === 'RESULT_CREATED' ? 'INFO' : 'HIGH', ...(metadata ? { metadata } : {}) }, session);
}
async function assertScope(ctx: ResultAuditContext, examId: string, session: ClientSession) {
  if (ctx.actor.role === UserRole.ADMIN) return;
  const teacher = await Teacher.findOne({ userId: ctx.actor.id, status: TeacherStatus.ACTIVE }).session(session).lean().exec();
  if (!teacher) throw new ApiError(403, 'Active teacher profile required');
  const exam = await Exam.findById(examId).session(session).lean().exec();
  const subject = exam && await Subject.findById(exam.subjectId).session(session).lean().exec();
  if (!subject || !await Course.exists({ _id: subject.courseId, teacherId: teacher._id }).session(session).exec()) throw new ScopeDeniedError();
}
// Force a real write on the same exam document that exam update/delete writes.
async function guardExam(examId: string, session: ClientSession) {
  const result = await Exam.collection.updateOne({ _id: new mongoose.Types.ObjectId(examId) }, { $inc: { resultMutationVersion: 1 } }, { session });
  if (!result.matchedCount) throw new ApiError(404, 'Exam not found');
}

// Convert timestamp to institution calendar date
const getInstitutionDate = (date: Date): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find(
    (part) => part.type === 'year'
  )?.value;

  const month = parts.find(
    (part) => part.type === 'month'
  )?.value;

  const day = parts.find(
    (part) => part.type === 'day'
  )?.value;

  return `${year}-${month}-${day}`;
};

// Validate student and examination eligibility
const validateResultEligibility = async (
  studentId: string,
  examId: string, session: ClientSession, ctx: ResultAuditContext
) => {
  const student = await Student.findById(studentId).session(session).lean().exec();
  const exam = await Exam.findById(examId).session(session).lean().exec();
  if (!student) {
    throw new ApiError(
      404,
      'Student not found'
    );
  }

  if (student.status !== StudentStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot record a result for an inactive student'
    );
  }

  if (!exam) {
    throw new ApiError(
      404,
      'Exam not found'
    );
  }

  // Prevent results before scheduled examination time
  if (exam.examDate.getTime() > Date.now()) {
    throw new ApiError(
      400,
      'Cannot record a result before the examination'
    );
  }

  const subject = await Subject.findById(
    exam.subjectId
  ).session(session)
    .lean()
    .exec();

  if (!subject) {
    throw new ApiError(
      404,
      'Associated subject not found'
    );
  }

  const courseId = subject.courseId.toString();

  const course = await Course.findById(courseId).session(session).lean().exec();
  const enrollment = await Enrollment.findOne({ studentId, courseId }).session(session).lean().exec();
  if (ctx.actor.role === UserRole.TEACHER && (!enrollment || ![EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED].includes(enrollment.status))) throw new ScopeDeniedError();
  if (!course) {
    throw new ApiError(
      404,
      'Associated course not found'
    );
  }

  if (!enrollment) {
    throw new ApiError(
      400,
      'Student is not enrolled in the examination course'
    );
  }

  // Allow active and completed enrollments
  if (
    enrollment.status !== EnrollmentStatus.ACTIVE &&
    enrollment.status !== EnrollmentStatus.COMPLETED
  ) {
    throw new ApiError(
      400,
      'Student does not have an eligible enrollment'
    );
  }

  // Compare institution calendar dates
  const examinationDate = getInstitutionDate(
    exam.examDate
  );

  const enrollmentDate = getInstitutionDate(
    enrollment.enrollmentDate
  );

  if (examinationDate < enrollmentDate) {
    throw new ApiError(
      400,
      'Examination date cannot precede enrollment date'
    );
  }

  return exam;
};

export const resultService = {
  // Create result
  async createResult(data: CreateResultInput, ctx: ResultAuditContext) {
    return mutate(ctx, 'RESULT_CREATED', null, async session => {
      await assertScope(ctx, data.examId, session);
      await guardExam(data.examId, session);
      const exam = await validateResultEligibility(data.studentId, data.examId, session, ctx);
      if (await resultRepository.findByStudentAndExam(data.studentId, data.examId, session)) throw new ApiError(409, 'Result already exists for this student and exam');
      const calculated = calculateResult(data.obtainedMarks, exam.totalMarks, exam.passingMarks);
      const result = await resultRepository.create({ ...data, grade: calculated.grade, status: calculated.status }, session);
      await record(ctx, 'RESULT_CREATED', result._id.toString(), session);
      return result;
    });
  },

  // Get all results
  async getAllResults(query: ResultQueryInput) {
    return resultRepository.findAll(query);
  },

  // Get result by ID
  async getResultById(id: string) {
    const result =
      await resultRepository.findById(id);

    if (!result) {
      throw new ApiError(
        404,
        'Result not found'
      );
    }

    return result;
  },

  // Get results by student
  async getResultsByStudent(
    studentId: string,
    query: ResultQueryInput
  ) {
    const student = await Student.exists({
      _id: studentId,
    });

    if (!student) {
      throw new ApiError(
        404,
        'Student not found'
      );
    }

    return resultRepository.findByStudentId(
      studentId,
      query
    );
  },

  // Get results by examination
  async getResultsByExam(
    examId: string,
    query: ResultQueryInput
  ) {
    const exam = await Exam.exists({
      _id: examId,
    });

    if (!exam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    return resultRepository.findByExamId(
      examId,
      query
    );
  },

  // Update result
  async updateResult(id: string, data: UpdateResultInput, ctx: ResultAuditContext) {
    return mutate(ctx, 'RESULT_UPDATED', id, async session => {
      const existing = await resultRepository.findRawById(id, session);
      if (!existing) {
        if (ctx.actor.role === UserRole.TEACHER) throw new ScopeDeniedError();
        throw new ApiError(404, 'Result not found');
      }
      await assertScope(ctx, existing.examId.toString(), session);
      const changes: UpdateResultInput & Partial<Pick<import('./result.types.js').IResult, 'grade' | 'status'>> = { ...data, ...(data.obtainedMarks !== undefined ? await (async () => {
        await guardExam(existing.examId.toString(), session);
        const exam = await Exam.findById(existing.examId).session(session).lean().exec();
        if (!exam) throw new ApiError(404, 'Associated exam not found');
        const { grade, status } = calculateResult(data.obtainedMarks!, exam.totalMarks, exam.passingMarks);
        return { grade, status };
      })() : {}) };
      const fields = ['obtainedMarks', 'grade', 'status', 'remarks'] as const;
      const changedFields = fields.filter(key => changes[key] !== undefined && changes[key] !== existing[key]);
      if (changedFields.length) {
        const updated = await resultRepository.updateById(id, changes, session);
        if (!updated) throw new ApiError(409, 'Result changed concurrently. Please retry.');
        await record(ctx, 'RESULT_UPDATED', id, session, { changedFields });
      }
      const result = ctx.actor.role === UserRole.TEACHER ? await resultRepository.findRawById(id, session) : await resultRepository.findById(id, session);
      if (!result) throw new ApiError(409, 'Result changed concurrently. Please retry.');
      return result;
    });
  },
  async deleteResult(id: string, ctx: ResultAuditContext): Promise<void> {
    await mutate(ctx, 'RESULT_DELETED', id, async session => {
      const existing = await resultRepository.findRawById(id, session);
      if (!existing) throw new ApiError(404, 'Result not found');
      await guardExam(existing.examId.toString(), session);
      if (!await resultRepository.deleteById(id, session)) throw new ApiError(409, 'Result changed concurrently. Please retry.');
      await record(ctx, 'RESULT_DELETED', id, session);
    });
  },

  // Generate student report card
  async getStudentReportCard(
    studentId: string,
    query: ReportCardQueryInput
  ) {
    const student = await Student.findById(
      studentId
    )
      .select('studentCode firstName lastName status')
      .lean()
      .exec();

    if (!student) {
      throw new ApiError(
        404,
        'Student not found'
      );
    }

    if (query.courseId) {
      const course = await Course.exists({
        _id: query.courseId,
      });

      if (!course) {
        throw new ApiError(
          404,
          'Course not found'
        );
      }
    }

    if (query.subjectId) {
      const subject = await Subject.findById(
        query.subjectId
      )
        .lean()
        .exec();

      if (!subject) {
        throw new ApiError(
          404,
          'Subject not found'
        );
      }

      if (
        query.courseId &&
        subject.courseId.toString() !==
          query.courseId.toLowerCase()
      ) {
        throw new ApiError(
          400,
          'Subject does not belong to the specified course'
        );
      }
    }

    const reportCard =
      await resultRepository.getStudentReportCard(
        studentId,
        query
      );

    return {
      student,
      reportCard,
    };
  },

  // Get examination statistics
  async getExamStatistics(examId: string) {
    const exam = await Exam.findById(examId)
      .select(
        'name examDate totalMarks passingMarks subjectId'
      )
      .lean()
      .exec();

    if (!exam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    const statistics =
      await resultRepository.getExamStatistics(
        examId
      );

    return {
      exam,
      statistics,
    };
  },
};