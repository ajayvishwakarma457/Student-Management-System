import { courseRepository } from './course.repository.js';

import { teacherRepository } from '../teachers/teacher.repository.js';

import { TeacherStatus } from '../teachers/teacher.types.js';

import { Subject } from '../subjects/subject.model.js';

import { Enrollment } from '../enrollments/enrollment.model.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateCourseInput,
  UpdateCourseInput,
  CourseQueryInput,
} from './course.validation.js';

// Validate assigned teacher
const validateTeacher = async (
  teacherId: string
): Promise<void> => {
  const teacher =
    await teacherRepository.findById(teacherId);

  if (!teacher) {
    throw new ApiError(
      404,
      'Teacher not found'
    );
  }

  if (teacher.status !== TeacherStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot assign course to an inactive teacher'
    );
  }
};

export const courseService = {
  // Create course
  async createCourse(data: CreateCourseInput) {
    const existingCourse =
      await courseRepository.findByCourseCode(
        data.courseCode
      );

    if (existingCourse) {
      throw new ApiError(
        409,
        'Course code already exists'
      );
    }

    // Validate teacher relationship
    await validateTeacher(data.teacherId);

    return courseRepository.create(data);
  },

  // Get all courses
  async getAllCourses(query: CourseQueryInput) {
    return courseRepository.findAll(query);
  },

  // Get course by ID
  async getCourseById(id: string) {
    const course =
      await courseRepository.findById(id);

    if (!course) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    return course;
  },

  // Update course
  async updateCourse(
    id: string,
    data: UpdateCourseInput
  ) {
    const course =
      await courseRepository.findById(id);

    if (!course) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    // Validate teacher if supplied
    if (data.teacherId) {
      await validateTeacher(data.teacherId);
    }

    const updatedCourse =
      await courseRepository.updateById(
        id,
        data
      );

    if (!updatedCourse) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    return updatedCourse;
  },

  // Delete course
  async deleteCourse(id: string) {
    const course =
      await courseRepository.findById(id);

    if (!course) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    // Check dependent records
    const [subject, enrollment] =
      await Promise.all([
        Subject.exists({
          courseId: id,
        }),

        Enrollment.exists({
          courseId: id,
        }),
      ]);

    if (subject) {
      throw new ApiError(
        409,
        'Cannot delete course with assigned subjects'
      );
    }

    if (enrollment) {
      throw new ApiError(
        409,
        'Cannot delete course with student enrollments'
      );
    }

    const deletedCourse =
      await courseRepository.deleteById(id);

    if (!deletedCourse) {
      throw new ApiError(
        404,
        'Course not found'
      );
    }

    return deletedCourse;
  },
};