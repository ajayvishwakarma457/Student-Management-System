import { resultQuerySchema, createResultSchema, updateResultSchema, resultIdSchema } from '../results/result.validation.js';
import { examQuerySchema, createExamSchema, updateExamSchema, examIdSchema } from '../exams/exam.validation.js';
import { attendanceQuerySchema, createAttendanceSchema, updateAttendanceSchema, attendanceIdSchema } from '../attendance/attendance.validation.js';
import type { Request, Response } from 'express';
import { ApiError } from '../../utils/api-error.js';
import { teacherPortalService } from './teacher-portal.service.js';
import { teacherCourseQuerySchema, teacherSubjectQuerySchema, teacherStudentQuerySchema, teacherEnrollmentQuerySchema } from './teacher-portal.validation.js';
import {
  teacherDashboardQuerySchema,
} from './teacher-portal.validation.js';

function requestId(req: Request) {
  return typeof req.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.id) ? req.id : null;
}
function actor(req: Request) {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  return req.user;
}
function send(res: Response, data: unknown) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ success: true, message: 'Resource retrieved successfully', data });
}
export const teacherPortalController = {

async getDashboard(req: Request, res: Response) {
  const user = actor(req);

  teacherDashboardQuerySchema.parse(req.query);

  const data =
    await teacherPortalService.getDashboard(user);

  send(res, data);
},

  async getProfile(req: Request, res: Response) {
    send(res, await teacherPortalService.getProfile(actor(req)));
  },
  async getCourses(req: Request, res: Response) {
    const query = teacherCourseQuerySchema.parse(req.query);
    send(res, await teacherPortalService.getCourses(actor(req), query));
  },
  async getSubjects(req: Request, res: Response) {
    const query = teacherSubjectQuerySchema.parse(req.query);
    send(res, await teacherPortalService.getSubjects(actor(req), query));
  },
  async getStudents(req: Request, res: Response) {
    const query = teacherStudentQuerySchema.parse(req.query);
    send(res, await teacherPortalService.getStudents(actor(req), query));
  },
  async getEnrollments(req: Request, res: Response) {
    const query = teacherEnrollmentQuerySchema.parse(req.query);
    send(res, await teacherPortalService.getEnrollments(actor(req), query));
  },
  async getAttendance(req: Request, res: Response) {
    send(res, await teacherPortalService.getAttendance(actor(req), attendanceQuerySchema.parse(req.query)));
  },
  async createAttendance(req: Request, res: Response) {
    const data = await teacherPortalService.createAttendance(actor(req), createAttendanceSchema.parse(req.body), requestId(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ success: true, message: 'Attendance created successfully', data });
  },
  async updateAttendance(req: Request, res: Response) {
    const { id } = attendanceIdSchema.parse(req.params);
    send(res, await teacherPortalService.updateAttendance(actor(req), id, updateAttendanceSchema.parse(req.body), requestId(req)));
  },
  async getExams(req: Request, res: Response) {
    send(res, await teacherPortalService.getExams(actor(req), examQuerySchema.parse(req.query)));
  },
  async createExam(req: Request, res: Response) {
    const data = await teacherPortalService.createExam(actor(req), createExamSchema.parse(req.body), requestId(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ success: true, message: 'Exam created successfully', data });
  },
  async updateExam(req: Request, res: Response) {
    const { id } = examIdSchema.parse(req.params);
    send(res, await teacherPortalService.updateExam(actor(req), id, updateExamSchema.parse(req.body), requestId(req)));
  },
  async getResults(req: Request, res: Response) {
    send(res, await teacherPortalService.getResults(actor(req), resultQuerySchema.parse(req.query)));
  },
  async createResult(req: Request, res: Response) {
    const data = await teacherPortalService.createResult(actor(req), createResultSchema.parse(req.body), requestId(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ success: true, message: 'Result created successfully', data });
  },
  async updateResult(req: Request, res: Response) {
    const { id } = resultIdSchema.parse(req.params);
    send(res, await teacherPortalService.updateResult(actor(req), id, updateResultSchema.parse(req.body), requestId(req)));
  },
};
