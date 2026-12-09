import type { RequestHandler } from 'express';

import { attendanceService } from './attendance.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateAttendanceInput,
  UpdateAttendanceInput,
  AttendanceQueryInput,
  AttendanceSummaryQueryInput,
} from './attendance.validation.js';

export const attendanceController = {
  // Mark attendance
  createAttendance: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateAttendanceInput;

    const attendance =
      await attendanceService.createAttendance(data);

    req.log.info(
      {
        attendanceId: attendance._id,
        studentId: data.studentId,
        subjectId: data.subjectId,
        status: data.status,
      },
      'Attendance created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        attendance,
        'Attendance created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all attendance records
  getAllAttendance: (async (_req, res) => {
    const query = res.locals.validated
      .query as AttendanceQueryInput;

    const result =
      await attendanceService.getAllAttendance(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Attendance retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get attendance by ID
  getAttendanceById: (async (_req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const attendance =
      await attendanceService.getAttendanceById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        attendance,
        'Attendance retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get attendance by student
  getAttendanceByStudent: (async (_req, res) => {
    const { studentId } =
      res.locals.validated.params as {
        studentId: string;
      };

    const query = res.locals.validated
      .query as AttendanceQueryInput;

    const result =
      await attendanceService.getAttendanceByStudent(
        studentId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Student attendance retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get attendance by subject
  getAttendanceBySubject: (async (_req, res) => {
    const { subjectId } =
      res.locals.validated.params as {
        subjectId: string;
      };

    const query = res.locals.validated
      .query as AttendanceQueryInput;

    const result =
      await attendanceService.getAttendanceBySubject(
        subjectId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Subject attendance retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get student attendance summary
  getStudentSummary: (async (_req, res) => {
    const { studentId } =
      res.locals.validated.params as {
        studentId: string;
      };

    const query = res.locals.validated
      .query as AttendanceSummaryQueryInput;

    const summary =
      await attendanceService.getStudentSummary(
        studentId,
        query
      );

    res.status(200).json(
      new ApiResponse(
        200,
        summary,
        'Attendance summary retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update attendance
  updateAttendance: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const data = res.locals.validated
      .body as UpdateAttendanceInput;

    const attendance =
      await attendanceService.updateAttendance(
        id,
        data
      );

    req.log.info(
      {
        attendanceId: id,
        status: attendance.status,
        updatedFields: Object.keys(data),
      },
      'Attendance updated successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        attendance,
        'Attendance updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete attendance
  deleteAttendance: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    await attendanceService.deleteAttendance(id);

    req.log.info(
      {
        attendanceId: id,
      },
      'Attendance deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Attendance deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};