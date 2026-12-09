import { subjectRepository } from './subject.repository.js';

import { courseRepository } from '../courses/course.repository.js';

import { CourseStatus } from '../courses/course.types.js';

import { Attendance } from '../attendance/attendance.model.js';

import { Exam } from '../exams/exam.model.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateSubjectInput,
  UpdateSubjectInput,
  SubjectQueryInput,
} from './subject.validation.js';

// Validate course relationship
const validateCourse = async (
  courseId: string
): Promise<void> => {
  const course =
    await courseRepository.findById(courseId);

  if (!course) {
    throw new ApiError(
      404,
      'Course not found'
    );
  }

  if (course.status !== CourseStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot create subject in an inactive course'
    );
  }
};

export const subjectService = {
  // Create subject
  async createSubject(data: CreateSubjectInput) {
    // Validate course relationship
    await validateCourse(data.courseId);

    // Check duplicate subject code within course
    const existingSubject =
      await subjectRepository.findByCourseAndCode(
        data.courseId,
        data.subjectCode
      );

    if (existingSubject) {
      throw new ApiError(
        409,
        'Subject code already exists in this course'
      );
    }

    return subjectRepository.create(data);
  },

  // Get all subjects
  async getAllSubjects(query: SubjectQueryInput) {
    return subjectRepository.findAll(query);
  },

  // Get subject by ID
  async getSubjectById(id: string) {
    const subject =
      await subjectRepository.findById(id);

    if (!subject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    return subject;
  },

  // Update subject
  async updateSubject(
    id: string,
    data: UpdateSubjectInput
  ) {
    const subject =
      await subjectRepository.findById(id);

    if (!subject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    const updatedSubject =
      await subjectRepository.updateById(
        id,
        data
      );

    if (!updatedSubject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    return updatedSubject;
  },

  // Delete subject
  async deleteSubject(id: string) {
    const subject =
      await subjectRepository.findById(id);

    if (!subject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    // Check dependent records
    const [attendance, exam] =
      await Promise.all([
        Attendance.exists({
          subjectId: id,
        }),

        Exam.exists({
          subjectId: id,
        }),
      ]);

    if (attendance) {
      throw new ApiError(
        409,
        'Cannot delete subject with attendance records'
      );
    }

    if (exam) {
      throw new ApiError(
        409,
        'Cannot delete subject with assigned exams'
      );
    }

    const deletedSubject =
      await subjectRepository.deleteById(id);

    if (!deletedSubject) {
      throw new ApiError(
        404,
        'Subject not found'
      );
    }

    return deletedSubject;
  },
};