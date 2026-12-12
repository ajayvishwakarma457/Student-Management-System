import { ApiError } from '../../utils/api-error.js';
import type { SubjectAuditContext } from './subject.service.js';
import type { Request, RequestHandler } from 'express';

import { subjectService } from './subject.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateSubjectInput,
  UpdateSubjectInput,
  SubjectQueryInput,
} from './subject.validation.js';

function auditContext(req: Request): SubjectAuditContext {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  const requestId = typeof req.id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(req.id) ? req.id : null;
  return { actor: req.user, requestId };
}

export const subjectController = {
  // Create subject
  createSubject: (async (req, res) => {
    const data =
      res.locals.validated.body as CreateSubjectInput;

    const subject =
      await subjectService.createSubject(data, auditContext(req));

    req.log.info(
      { subjectId: subject._id },
      'Subject created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        subject,
        'Subject created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all subjects
  getAllSubjects: (async (_req, res) => {
    const query =
      res.locals.validated.query as SubjectQueryInput;

    const result =
      await subjectService.getAllSubjects(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Subjects retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get subject by ID
  getSubjectById: (async (_req, res) => {
    const { id } =
      res.locals.validated.params as { id: string };

    const subject =
      await subjectService.getSubjectById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        subject,
        'Subject retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update subject
  updateSubject: (async (req, res) => {
    const { id } =
      res.locals.validated.params as { id: string };

    const data =
      res.locals.validated.body as UpdateSubjectInput;

    const subject =
      await subjectService.updateSubject(id, data, auditContext(req));

    req.log.info(
      { subjectId: id },
      'Subject updated successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        subject,
        'Subject updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete subject
  deleteSubject: (async (req, res) => {
    const { id } =
      res.locals.validated.params as { id: string };

    await subjectService.deleteSubject(id, auditContext(req));

    req.log.info(
      { subjectId: id },
      'Subject deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Subject deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};
