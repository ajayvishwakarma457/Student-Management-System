import { ApiError } from '../../utils/api-error.js';
import type { CourseAuditContext } from './course.service.js';
import type { Request, RequestHandler } from 'express';

import { courseService } from './course.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateCourseInput,
  UpdateCourseInput,
  CourseQueryInput,
} from './course.validation.js';

function auditContext(req: Request): CourseAuditContext {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  const requestId = typeof req.id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(req.id) ? req.id : null;
  return { actor: req.user, requestId };
}

export const courseController = {
  // Create course
  createCourse: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateCourseInput;

    const course =
      await courseService.createCourse(data, auditContext(req));

    req.log.info(
      {
        courseId: course._id,
        teacherId: data.teacherId,
      },
      'Course created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        course,
        'Course created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all courses
  getAllCourses: (async (_req, res) => {
    const query = res.locals.validated
      .query as CourseQueryInput;

    const result =
      await courseService.getAllCourses(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Courses retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get course by ID
  getCourseById: (async (_req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    const course =
      await courseService.getCourseById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        course,
        'Course retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update course
  updateCourse: (async (req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    const data = res.locals.validated
      .body as UpdateCourseInput;

    const course =
      await courseService.updateCourse(id, data, auditContext(req));

    req.log.info(
      {
        courseId: id,
        updatedFields: Object.keys(data),
        ...(data.teacherId && {
          teacherId: data.teacherId,
        }),
      },
      'Course updated successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        course,
        'Course updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete course
  deleteCourse: (async (req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    await courseService.deleteCourse(id, auditContext(req));

    req.log.info(
      { courseId: id },
      'Course deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Course deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};