import { ApiError } from '../../utils/api-error.js';
import type { Request, RequestHandler } from 'express';

import { examService, type ExamAuditContext } from './exam.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateExamInput,
  UpdateExamInput,
  ExamQueryInput,
  UpcomingExamQueryInput,
} from './exam.validation.js';

function auditContext(req: Request): ExamAuditContext {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  const requestId = typeof req.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.id) ? req.id : null;
  return { actor: req.user, requestId };
}

export const examController = {
  // Create examination
  createExam: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateExamInput;

    const exam =
      await examService.createExam(data, auditContext(req));

    req.log.info(
      {
        examId: exam._id,
        subjectId: data.subjectId,
        examDate: data.examDate,
      },
      'Exam created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        exam,
        'Exam created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all examinations
  getAllExams: (async (_req, res) => {
    const query = res.locals.validated
      .query as ExamQueryInput;

    const result =
      await examService.getAllExams(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Exams retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get examination by ID
  getExamById: (async (_req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const exam =
      await examService.getExamById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        exam,
        'Exam retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get examinations by subject
  getExamsBySubject: (async (_req, res) => {
    const { subjectId } =
      res.locals.validated.params as {
        subjectId: string;
      };

    const query = res.locals.validated
      .query as ExamQueryInput;

    const result =
      await examService.getExamsBySubject(
        subjectId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Subject exams retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get upcoming examinations
  getUpcomingExams: (async (_req, res) => {
    const query = res.locals.validated
      .query as UpcomingExamQueryInput;

    const result =
      await examService.getUpcomingExams(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Upcoming exams retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update examination
  updateExam: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const data = res.locals.validated
      .body as UpdateExamInput;

    const exam =
      await examService.updateExam(id, data, auditContext(req));

    req.log.info(
      {
        examId: id,
        updatedFields: Object.keys(data),
      },
      'Exam update processed successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        exam,
        'Exam updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete examination
  deleteExam: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    await examService.deleteExam(id, auditContext(req));

    req.log.info(
      {
        examId: id,
      },
      'Exam deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Exam deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};