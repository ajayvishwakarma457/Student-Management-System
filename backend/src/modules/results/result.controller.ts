import type { Request } from 'express';
import { ApiError } from '../../utils/api-error.js';
import type { ResultAuditContext } from './result.service.js';
import type { RequestHandler } from 'express';

import { resultService } from './result.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateResultInput,
  UpdateResultInput,
  ResultQueryInput,
  ReportCardQueryInput,
} from './result.validation.js';

function auditContext(req: Request): ResultAuditContext {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  const requestId = typeof req.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.id) ? req.id : null;
  return { actor: req.user, requestId };
}
export const resultController = {
  // Create result
  createResult: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateResultInput;

    const result =
      await resultService.createResult(data, auditContext(req));

    req.log.info(
      {
        resultId: result._id,
        studentId: data.studentId,
        examId: data.examId,
      },
      'Result created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        result,
        'Result created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all results
  getAllResults: (async (_req, res) => {
    const query = res.locals.validated
      .query as ResultQueryInput;

    const results =
      await resultService.getAllResults(query);

    res.status(200).json(
      new ApiResponse(
        200,
        results,
        'Results retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get result by ID
  getResultById: (async (_req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const result =
      await resultService.getResultById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Result retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get results by student
  getResultsByStudent: (async (_req, res) => {
    const { studentId } =
      res.locals.validated.params as {
        studentId: string;
      };

    const query = res.locals.validated
      .query as ResultQueryInput;

    const results =
      await resultService.getResultsByStudent(
        studentId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        results,
        'Student results retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get results by examination
  getResultsByExam: (async (_req, res) => {
    const { examId } =
      res.locals.validated.params as {
        examId: string;
      };

    const query = res.locals.validated
      .query as ResultQueryInput;

    const results =
      await resultService.getResultsByExam(
        examId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        results,
        'Examination results retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update result
  updateResult: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const data = res.locals.validated
      .body as UpdateResultInput;

    const result =
      await resultService.updateResult(id, data, auditContext(req));

    req.log.info(
      {
        resultId: id,
        updatedFields: Object.keys(data),
      },
      'Result updated successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Result updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete result
  deleteResult: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    await resultService.deleteResult(id, auditContext(req));

    req.log.info(
      {
        resultId: id,
      },
      'Result deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Result deleted successfully'
      )
    );
  }) satisfies RequestHandler,

  // Generate student report card
  getStudentReportCard: (async (_req, res) => {
    const { studentId } =
      res.locals.validated.params as {
        studentId: string;
      };

    const query = res.locals.validated
      .query as ReportCardQueryInput;

    const reportCard =
      await resultService.getStudentReportCard(
        studentId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        reportCard,
        'Student report card retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get examination statistics
  getExamStatistics: (async (_req, res) => {
    const { examId } =
      res.locals.validated.params as {
        examId: string;
      };

    const statistics =
      await resultService.getExamStatistics(
        examId
      );

    res.status(200).json(
      new ApiResponse(
        200,
        statistics,
        'Examination statistics retrieved successfully'
      )
    );
  }) satisfies RequestHandler,
};