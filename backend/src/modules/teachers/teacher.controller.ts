import { ApiError } from '../../utils/api-error.js';
import type { TeacherAuditContext } from './teacher.service.js';
import type { Request, RequestHandler } from 'express';

import { teacherService } from './teacher.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateTeacherInput,
  UpdateTeacherInput,
  TeacherQueryInput,
} from './teacher.validation.js';

function auditContext(req: Request): TeacherAuditContext {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  const requestId = typeof req.id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(req.id) ? req.id : null;
  return { actor: req.user, requestId };
}

export const teacherController = {
  // Create teacher
  createTeacher: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateTeacherInput;

    const teacher =
      await teacherService.createTeacher(data, auditContext(req));

    req.log.info(
      { teacherId: teacher._id },
      'Teacher created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        teacher,
        'Teacher created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all teachers
  getAllTeachers: (async (_req, res) => {
    const query = res.locals.validated
      .query as TeacherQueryInput;

    const result =
      await teacherService.getAllTeachers(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Teachers retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get teacher by ID
  getTeacherById: (async (_req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    const teacher =
      await teacherService.getTeacherById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        teacher,
        'Teacher retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update teacher
  updateTeacher: (async (req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    const data = res.locals.validated
      .body as UpdateTeacherInput;

    const teacher =
      await teacherService.updateTeacher(id, data, auditContext(req));

    req.log.info(
      { teacherId: id },
      'Teacher updated successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        teacher,
        'Teacher updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete teacher
  deleteTeacher: (async (req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    await teacherService.deleteTeacher(id, auditContext(req));

    req.log.info(
      { teacherId: id },
      'Teacher deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Teacher deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};
