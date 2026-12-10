import { studentAttendanceQuerySchema, studentAttendanceSummaryQuerySchema } from './student-portal.validation.js';
import { studentCourseQuerySchema, studentSubjectQuerySchema, studentEnrollmentQuerySchema } from './student-portal.validation.js';
import type { Request, Response } from 'express';
import { ApiError } from '../../utils/api-error.js';
import { studentPortalService } from './student-portal.service.js';
import { studentProfileQuerySchema } from './student-portal.validation.js';

function actor(req: Request) {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  return req.user;
}

function send(res: Response, data: unknown) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ success: true, message: 'Resource retrieved successfully', data });
}

export const studentPortalController = {
  async getProfile(req: Request, res: Response) {
    studentProfileQuerySchema.parse(req.query);
    send(res, await studentPortalService.getProfile(actor(req)));
  },

  async getDetailedProfile(req: Request, res: Response) {
    studentProfileQuerySchema.parse(req.query);
    send(res, await studentPortalService.getDetailedProfile(actor(req)));
  },
  async getCourses(req: Request, res: Response) {
    const query = studentCourseQuerySchema.parse(req.query);
    send(res, await studentPortalService.getCourses(actor(req), query));
  },
  async getSubjects(req: Request, res: Response) {
    const query = studentSubjectQuerySchema.parse(req.query);
    send(res, await studentPortalService.getSubjects(actor(req), query));
  },
  async getEnrollments(req: Request, res: Response) {
    const query = studentEnrollmentQuerySchema.parse(req.query);
    send(res, await studentPortalService.getEnrollments(actor(req), query));
  },

  async getAttendance(req: Request, res: Response) {
    const query = studentAttendanceQuerySchema.parse(req.query);
    send(res, await studentPortalService.getAttendance(actor(req), query));
  },
  async getAttendanceSummary(req: Request, res: Response) {
    const query = studentAttendanceSummaryQuerySchema.parse(req.query);
    send(res, await studentPortalService.getAttendanceSummary(actor(req), query));
  },
};
