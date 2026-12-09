import { resultRepository } from './result.repository.js';

import { Student } from '../students/student.model.js';
import { Exam } from '../exams/exam.model.js';
import { Subject } from '../subjects/subject.model.js';
import { Course } from '../courses/course.model.js';

import { enrollmentRepository } from '../enrollments/enrollment.repository.js';

import { StudentStatus } from '../students/student.types.js';
import { EnrollmentStatus } from '../enrollments/enrollment.types.js';

import { ApiError } from '../../utils/api-error.js';
import { calculateResult } from '../../utils/calculate-result.js';

import type {
  CreateResultInput,
  UpdateResultInput,
  ResultQueryInput,
  ReportCardQueryInput,
} from './result.validation.js';

// Convert timestamp to institution calendar date
const getInstitutionDate = (date: Date): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find(
    (part) => part.type === 'year'
  )?.value;

  const month = parts.find(
    (part) => part.type === 'month'
  )?.value;

  const day = parts.find(
    (part) => part.type === 'day'
  )?.value;

  return `${year}-${month}-${day}`;
};

// Validate student and examination eligibility
const validateResultEligibility = async (
  studentId: string,
  examId: string
) => {
  const [student, exam] = await Promise.all([
    Student.findById(studentId).lean().exec(),

    Exam.findById(examId).lean().exec(),
  ]);

  if (!student) {
    throw new ApiError(
      404,
      'Student not found'
    );
  }

  if (student.status !== StudentStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot record a result for an inactive student'
    );
  }

  if (!exam) {
    throw new ApiError(
      404,
      'Exam not found'
    );
  }

  // Prevent results before scheduled examination time
  if (exam.examDate.getTime() > Date.now()) {
    throw new ApiError(
      400,
      'Cannot record a result before the examination'
    );
  }

  const subject = await Subject.findById(
    exam.subjectId
  )
    .lean()
    .exec();

  if (!subject) {
    throw new ApiError(
      404,
      'Associated subject not found'
    );
  }

  const courseId = subject.courseId.toString();

  const [course, enrollment] = await Promise.all([
    Course.findById(courseId)
      .lean()
      .exec(),

    enrollmentRepository.findByStudentAndCourse(
      studentId,
      courseId
    ),
  ]);

  if (!course) {
    throw new ApiError(
      404,
      'Associated course not found'
    );
  }

  if (!enrollment) {
    throw new ApiError(
      400,
      'Student is not enrolled in the examination course'
    );
  }

  // Allow active and completed enrollments
  if (
    enrollment.status !== EnrollmentStatus.ACTIVE &&
    enrollment.status !== EnrollmentStatus.COMPLETED
  ) {
    throw new ApiError(
      400,
      'Student does not have an eligible enrollment'
    );
  }

  // Compare institution calendar dates
  const examinationDate = getInstitutionDate(
    exam.examDate
  );

  const enrollmentDate = getInstitutionDate(
    enrollment.enrollmentDate
  );

  if (examinationDate < enrollmentDate) {
    throw new ApiError(
      400,
      'Examination date cannot precede enrollment date'
    );
  }

  return exam;
};

export const resultService = {
  // Create result
  async createResult(data: CreateResultInput) {
    const exam = await validateResultEligibility(
      data.studentId,
      data.examId
    );

    // Prevent duplicate student-exam results
    const existingResult =
      await resultRepository.findByStudentAndExam(
        data.studentId,
        data.examId
      );

    if (existingResult) {
      throw new ApiError(
        409,
        'Result already exists for this student and exam'
      );
    }

    // Validate marks and calculate grade/status
    const calculated = calculateResult(
      data.obtainedMarks,
      exam.totalMarks,
      exam.passingMarks
    );

    return resultRepository.create({
      ...data,
      grade: calculated.grade,
      status: calculated.status,
    });
  },

  // Get all results
  async getAllResults(query: ResultQueryInput) {
    return resultRepository.findAll(query);
  },

  // Get result by ID
  async getResultById(id: string) {
    const result =
      await resultRepository.findById(id);

    if (!result) {
      throw new ApiError(
        404,
        'Result not found'
      );
    }

    return result;
  },

  // Get results by student
  async getResultsByStudent(
    studentId: string,
    query: ResultQueryInput
  ) {
    const student = await Student.exists({
      _id: studentId,
    });

    if (!student) {
      throw new ApiError(
        404,
        'Student not found'
      );
    }

    return resultRepository.findByStudentId(
      studentId,
      query
    );
  },

  // Get results by examination
  async getResultsByExam(
    examId: string,
    query: ResultQueryInput
  ) {
    const exam = await Exam.exists({
      _id: examId,
    });

    if (!exam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    return resultRepository.findByExamId(
      examId,
      query
    );
  },

  // Update result
  async updateResult(
    id: string,
    data: UpdateResultInput
  ) {
    const existingResult =
      await resultRepository.findRawById(id);

    if (!existingResult) {
      throw new ApiError(
        404,
        'Result not found'
      );
    }

    // Recalculate only when marks are supplied
    if (data.obtainedMarks !== undefined) {
      const exam = await Exam.findById(
        existingResult.examId
      )
        .lean()
        .exec();

      if (!exam) {
        throw new ApiError(
          404,
          'Associated exam not found'
        );
      }

      const calculated = calculateResult(
        data.obtainedMarks,
        exam.totalMarks,
        exam.passingMarks
      );

      const updatedResult =
        await resultRepository.updateById(id, {
          ...data,
          grade: calculated.grade,
          status: calculated.status,
        });

      if (!updatedResult) {
        throw new ApiError(
          404,
          'Result not found'
        );
      }

      return updatedResult;
    }

    // Remarks-only update
    const updatedResult =
      await resultRepository.updateById(id, data);

    if (!updatedResult) {
      throw new ApiError(
        404,
        'Result not found'
      );
    }

    return updatedResult;
  },

  // Delete result
  async deleteResult(id: string): Promise<void> {
    const deletedResult =
      await resultRepository.deleteById(id);

    if (!deletedResult) {
      throw new ApiError(
        404,
        'Result not found'
      );
    }
  },

  // Generate student report card
  async getStudentReportCard(
    studentId: string,
    query: ReportCardQueryInput
  ) {
    const student = await Student.findById(
      studentId
    )
      .select('studentCode firstName lastName status')
      .lean()
      .exec();

    if (!student) {
      throw new ApiError(
        404,
        'Student not found'
      );
    }

    if (query.courseId) {
      const course = await Course.exists({
        _id: query.courseId,
      });

      if (!course) {
        throw new ApiError(
          404,
          'Course not found'
        );
      }
    }

    if (query.subjectId) {
      const subject = await Subject.findById(
        query.subjectId
      )
        .lean()
        .exec();

      if (!subject) {
        throw new ApiError(
          404,
          'Subject not found'
        );
      }

      if (
        query.courseId &&
        subject.courseId.toString() !==
          query.courseId.toLowerCase()
      ) {
        throw new ApiError(
          400,
          'Subject does not belong to the specified course'
        );
      }
    }

    const reportCard =
      await resultRepository.getStudentReportCard(
        studentId,
        query
      );

    return {
      student,
      reportCard,
    };
  },

  // Get examination statistics
  async getExamStatistics(examId: string) {
    const exam = await Exam.findById(examId)
      .select(
        'name examDate totalMarks passingMarks subjectId'
      )
      .lean()
      .exec();

    if (!exam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    const statistics =
      await resultRepository.getExamStatistics(
        examId
      );

    return {
      exam,
      statistics,
    };
  },
};