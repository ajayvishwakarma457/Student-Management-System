import type { RequestHandler } from 'express';

import { studentService } from './student.service.js';
import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateStudentInput,
  UpdateStudentInput,
  StudentQueryInput,
} from './student.validation.js';

export const studentController = {
  // Create student
  createStudent: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateStudentInput;

    const student =
      await studentService.createStudent(data);

    req.log.info(
      { studentId: student._id },
      'Student created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        student,
        'Student created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all students
  getAllStudents: (async (_req, res) => {
    const query = res.locals.validated
      .query as StudentQueryInput;

    const result =
      await studentService.getAllStudents(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Students retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get student by ID
  getStudentById: (async (_req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    const student =
      await studentService.getStudentById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        student,
        'Student retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update student
  updateStudent: (async (req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    const data = res.locals.validated
      .body as UpdateStudentInput;

    const student =
      await studentService.updateStudent(id, data);

    req.log.info(
      { studentId: id },
      'Student updated successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        student,
        'Student updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete student
  deleteStudent: (async (req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    await studentService.deleteStudent(id);

    req.log.info(
      { studentId: id },
      'Student deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Student deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};