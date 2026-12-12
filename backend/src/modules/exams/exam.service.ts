import mongoose, { type ClientSession } from 'mongoose';
import { UserRole } from '../../constants/roles.js';
import type { AuthUser } from '../auth/auth.types.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import { Teacher } from '../teachers/teacher.model.js';
import { TeacherStatus } from '../teachers/teacher.types.js';
import { ScopeDeniedError } from '../../utils/security-audit.js';
import { examRepository } from './exam.repository.js';

import { Subject } from '../subjects/subject.model.js';

import { Course } from '../courses/course.model.js';

import { CourseStatus } from '../courses/course.types.js';

import { Result } from '../results/result.model.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateExamInput,
  UpdateExamInput,
  ExamQueryInput,
  UpcomingExamQueryInput,
} from './exam.validation.js';

export type ExamAuditContext = { actor: AuthUser; requestId: string | null };
type ExamAction = 'EXAM_CREATED' | 'EXAM_UPDATED' | 'EXAM_DELETED';
async function mutate<T>(ctx: ExamAuditContext, action: ExamAction, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN && (ctx.actor.role !== UserRole.TEACHER || action === 'EXAM_DELETED')) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try { return await session.withTransaction(() => work(session)); }
  catch (error) {
    if (error instanceof ApiError && !(error instanceof ScopeDeniedError) && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'EXAM', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: ExamAuditContext, action: ExamAction, id: string, session: ClientSession, metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'EXAM', resourceId: id, outcome: 'SUCCESS', severity: action === 'EXAM_DELETED' ? 'HIGH' : 'INFO', ...(metadata ? { metadata } : {}) }, session);
}
async function assertScope(ctx: ExamAuditContext, subjectId: string, session: ClientSession) {
  if (ctx.actor.role === UserRole.ADMIN) return;
  const teacher = await Teacher.findOne({ userId: ctx.actor.id, status: TeacherStatus.ACTIVE }).session(session).lean().exec();
  if (!teacher) throw new ApiError(403, 'Active teacher profile required');
  const subject = await Subject.findById(subjectId).session(session).lean().exec();
  if (!subject || !await Course.exists({ _id: subject.courseId, teacherId: teacher._id }).session(session).exec()) throw new ScopeDeniedError();
}

// Validate subject and associated course
const validateSubjectEligibility = async (
  subjectId: string, session: ClientSession
): Promise<void> => {
  const subject = await Subject.findById(subjectId).session(session)
    .lean()
    .exec();

  if (!subject) {
    throw new ApiError(
      404,
      'Subject not found'
    );
  }

  const course = await Course.findById(
    subject.courseId
  ).session(session)
    .lean()
    .exec();

  if (!course) {
    throw new ApiError(
      404,
      'Associated course not found'
    );
  }

  if (course.status !== CourseStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot create an exam for an inactive course'
    );
  }
};

// Validate marks configuration
const validateMarks = (
  totalMarks: number,
  passingMarks: number
): void => {
  if (
    !Number.isSafeInteger(totalMarks) ||
    totalMarks < 1
  ) {
    throw new ApiError(
      400,
      'Total marks must be a positive safe integer'
    );
  }

  if (
    !Number.isSafeInteger(passingMarks) ||
    passingMarks < 1
  ) {
    throw new ApiError(
      400,
      'Passing marks must be a positive safe integer'
    );
  }

  if (passingMarks > totalMarks) {
    throw new ApiError(
      400,
      'Passing marks cannot exceed total marks'
    );
  }
};

// Check whether examination results exist
const hasExamResults = async (
  examId: string, session: ClientSession
): Promise<boolean> => {
  const result = await Result.exists({
    examId,
  }).session(session).exec();

  return Boolean(result);
};

export const examService = {
  // Create examination
  async createExam(data: CreateExamInput, ctx: ExamAuditContext) {
    return mutate(ctx, 'EXAM_CREATED', null, async session => {
      await assertScope(ctx, data.subjectId, session);
      await validateSubjectEligibility(data.subjectId, session);
      validateMarks(data.totalMarks, data.passingMarks);
      const exam = await examRepository.create(data, session);
      await record(ctx, 'EXAM_CREATED', exam._id.toString(), session);
      return exam;
    });
  },

  // Get all examinations
  async getAllExams(query: ExamQueryInput) {
    return examRepository.findAll(query);
  },

  // Get examination by ID
  async getExamById(id: string) {
    const exam =
      await examRepository.findById(id);

    if (!exam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    return exam;
  },

  // Get examinations by subject
  async getExamsBySubject(
    subjectId: string,
    query: ExamQueryInput
  ) {
    const subject = await Subject.exists({
      _id: subjectId,
    });

    if (!subject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    return examRepository.findBySubjectId(
      subjectId,
      query
    );
  },

  // Get upcoming examinations
  async getUpcomingExams(
    query: UpcomingExamQueryInput
  ) {
    if (query.subjectId) {
      const subject = await Subject.exists({
        _id: query.subjectId,
      });

      if (!subject) {
        throw new ApiError(
          404,
          'Subject not found'
        );
      }
    }

    return examRepository.findUpcoming(query);
  },

  // Update examination
  async updateExam(id: string, data: UpdateExamInput, ctx: ExamAuditContext) {
    return mutate(ctx, 'EXAM_UPDATED', id, async session => {
      const existing = await examRepository.findRawById(id, session);
      const teacher = ctx.actor.role === UserRole.TEACHER;
      if (!existing) {
        if (teacher) throw new ScopeDeniedError();
        throw new ApiError(404, 'Exam not found');
      }
      await assertScope(ctx, existing.subjectId.toString(), session);
      const total = data.totalMarks ?? existing.totalMarks;
      const passing = data.passingMarks ?? existing.passingMarks;
      validateMarks(total, passing);
      const fields = ['name', 'examDate', 'totalMarks', 'passingMarks'] as const;
      const changedFields = fields.filter(key => {
        if (key === 'examDate') return data.examDate !== undefined && data.examDate.getTime() !== existing.examDate.getTime();
        return data[key] !== undefined && data[key] !== existing[key];
      });
      if (changedFields.some(key => key !== 'name') && await hasExamResults(id, session)) {
        throw new ApiError(409, 'Cannot change exam marks or date after results have been recorded');
      }
      const updated = changedFields.length ? await examRepository.updateById(id, data, session, existing) : existing;
      if (!updated) throw new ApiError(409, 'Exam changed concurrently. Please retry.');
      if (changedFields.length) await record(ctx, 'EXAM_UPDATED', id, session, { changedFields });
      if (teacher) return updated;
      const populated = await examRepository.findById(id, session);
      if (!populated) throw new ApiError(409, 'Exam changed concurrently. Please retry.');
      return populated;
    });
  },
  async deleteExam(id: string, ctx: ExamAuditContext) {
    return mutate(ctx, 'EXAM_DELETED', id, async session => {
      const exam = await examRepository.findRawById(id, session);
      if (!exam) throw new ApiError(404, 'Exam not found');
      if (await hasExamResults(id, session)) throw new ApiError(409, 'Cannot delete an exam with existing results');
      const deleted = await examRepository.deleteById(id, session);
      if (!deleted) throw new ApiError(409, 'Exam changed concurrently. Please retry.');
      await record(ctx, 'EXAM_DELETED', id, session);
      return deleted;
    });
  },
};
