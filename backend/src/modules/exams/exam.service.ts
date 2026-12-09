import { examRepository } from './exam.repository.js';

import { Subject } from '../subjects/subject.model.js';

import { Course } from '../courses/course.model.js';

import { CourseStatus } from '../courses/course.types.js';

import { Result } from '../results/result.model.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateExamInput,
  UpdateExamInput,
  ExamQueryInput,
  UpcomingExamQueryInput,
} from './exam.validation.js';

// Validate subject and associated course
const validateSubjectEligibility = async (
  subjectId: string
): Promise<void> => {
  const subject = await Subject.findById(subjectId)
    .lean()
    .exec();

  if (!subject) {
    throw new ApiError(
      404,
      'Subject not found'
    );
  }

  const course = await Course.findById(
    subject.courseId
  )
    .lean()
    .exec();

  if (!course) {
    throw new ApiError(
      404,
      'Associated course not found'
    );
  }

  if (course.status !== CourseStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot create an exam for an inactive course'
    );
  }
};

// Validate marks configuration
const validateMarks = (
  totalMarks: number,
  passingMarks: number
): void => {
  if (
    !Number.isSafeInteger(totalMarks) ||
    totalMarks < 1
  ) {
    throw new ApiError(
      400,
      'Total marks must be a positive safe integer'
    );
  }

  if (
    !Number.isSafeInteger(passingMarks) ||
    passingMarks < 1
  ) {
    throw new ApiError(
      400,
      'Passing marks must be a positive safe integer'
    );
  }

  if (passingMarks > totalMarks) {
    throw new ApiError(
      400,
      'Passing marks cannot exceed total marks'
    );
  }
};

// Check whether examination results exist
const hasExamResults = async (
  examId: string
): Promise<boolean> => {
  const result = await Result.exists({
    examId,
  });

  return Boolean(result);
};

export const examService = {
  // Create examination
  async createExam(data: CreateExamInput) {
    await validateSubjectEligibility(
      data.subjectId
    );

    validateMarks(
      data.totalMarks,
      data.passingMarks
    );

    return examRepository.create(data);
  },

  // Get all examinations
  async getAllExams(query: ExamQueryInput) {
    return examRepository.findAll(query);
  },

  // Get examination by ID
  async getExamById(id: string) {
    const exam =
      await examRepository.findById(id);

    if (!exam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    return exam;
  },

  // Get examinations by subject
  async getExamsBySubject(
    subjectId: string,
    query: ExamQueryInput
  ) {
    const subject = await Subject.exists({
      _id: subjectId,
    });

    if (!subject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    return examRepository.findBySubjectId(
      subjectId,
      query
    );
  },

  // Get upcoming examinations
  async getUpcomingExams(
    query: UpcomingExamQueryInput
  ) {
    if (query.subjectId) {
      const subject = await Subject.exists({
        _id: query.subjectId,
      });

      if (!subject) {
        throw new ApiError(
          404,
          'Subject not found'
        );
      }
    }

    return examRepository.findUpcoming(query);
  },

  // Update examination
  async updateExam(
    id: string,
    data: UpdateExamInput
  ) {
    const existingExam =
      await examRepository.findRawById(id);

    if (!existingExam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    // Merge existing and incoming marks
    const totalMarks =
      data.totalMarks ??
      existingExam.totalMarks;

    const passingMarks =
      data.passingMarks ??
      existingExam.passingMarks;

    validateMarks(
      totalMarks,
      passingMarks
    );

    // Detect actual marks changes
    const marksChanged =
      totalMarks !== existingExam.totalMarks ||
      passingMarks !== existingExam.passingMarks;

    // Detect actual examination date changes
    const dateChanged =
      data.examDate !== undefined &&
      data.examDate.getTime() !==
        existingExam.examDate.getTime();

    // Protect existing examination results
    if (marksChanged || dateChanged) {
      const resultsExist =
        await hasExamResults(id);

      if (resultsExist) {
        throw new ApiError(
          409,
          'Cannot change exam marks or date after results have been recorded'
        );
      }
    }

    const updatedExam =
      await examRepository.updateById(
        id,
        data
      );

    if (!updatedExam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    return updatedExam;
  },

  // Delete examination
  async deleteExam(id: string) {
    const exam =
      await examRepository.findRawById(id);

    if (!exam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    const resultsExist =
      await hasExamResults(id);

    if (resultsExist) {
      throw new ApiError(
        409,
        'Cannot delete an exam with existing results'
      );
    }

    const deletedExam =
      await examRepository.deleteById(id);

    if (!deletedExam) {
      throw new ApiError(
        404,
        'Exam not found'
      );
    }

    return deletedExam;
  },
};