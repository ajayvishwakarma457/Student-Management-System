import type { RequestHandler } from 'express';

import { enrollmentService, type EnrollmentAuditContext } from './enrollment.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateEnrollmentInput,
  UpdateEnrollmentInput,
  EnrollmentQueryInput,
} from './enrollment.validation.js';

import type { Request } from 'express';
import { ApiError } from '../../utils/api-error.js';
function auditContext(req: Request): EnrollmentAuditContext {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  return { actor: req.user, requestId: typeof req.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.id) ? req.id : null };
}
export const enrollmentController = {
  // Create enrollment
  createEnrollment: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateEnrollmentInput;

    const enrollment =
      await enrollmentService.createEnrollment(data, auditContext(req));

    req.log.info(
      {
        enrollmentId: enrollment._id,
        studentId: data.studentId,
        courseId: data.courseId,
      },
      'Enrollment created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        enrollment,
        'Enrollment created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all enrollments
  getAllEnrollments: (async (_req, res) => {
    const query = res.locals.validated
      .query as EnrollmentQueryInput;

    const result =
      await enrollmentService.getAllEnrollments(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Enrollments retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get enrollment by ID
  getEnrollmentById: (async (_req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const enrollment =
      await enrollmentService.getEnrollmentById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        enrollment,
        'Enrollment retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get student's enrollments
  getEnrollmentsByStudent: (async (_req, res) => {
    const { studentId } =
      res.locals.validated.params as {
        studentId: string;
      };

    const query = res.locals.validated
      .query as EnrollmentQueryInput;

    const result =
      await enrollmentService.getEnrollmentsByStudent(
        studentId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Student enrollments retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get course's enrollments
  getEnrollmentsByCourse: (async (_req, res) => {
    const { courseId } =
      res.locals.validated.params as {
        courseId: string;
      };

    const query = res.locals.validated
      .query as EnrollmentQueryInput;

    const result =
      await enrollmentService.getEnrollmentsByCourse(
        courseId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Course enrollments retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update enrollment status
  updateEnrollment: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const data = res.locals.validated
      .body as UpdateEnrollmentInput;

    const enrollment =
      await enrollmentService.updateEnrollment(
        id,
        data, auditContext(req)
      );

    req.log.info(
      {
        enrollmentId: id,
        status: enrollment.status,
      },
      'Enrollment status update processed successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        enrollment,
        'Enrollment status updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete enrollment
  deleteEnrollment: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    await enrollmentService.deleteEnrollment(id, auditContext(req));

    req.log.info(
      {
        enrollmentId: id,
      },
      'Enrollment deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Enrollment deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};