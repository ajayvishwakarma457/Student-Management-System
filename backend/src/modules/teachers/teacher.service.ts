import { teacherRepository } from './teacher.repository.js';

import { ApiError } from '../../utils/api-error.js';

import { User } from '../users/user.model.js';

import { Course } from '../courses/course.model.js';

import { UserRole } from '../../constants/roles.js';

import type {
  CreateTeacherInput,
  UpdateTeacherInput,
  TeacherQueryInput,
} from './teacher.validation.js';

export const teacherService = {
  // Create teacher
  async createTeacher(data: CreateTeacherInput) {
    // Check duplicate email and teacher code
    const [existingEmail, existingCode] =
      await Promise.all([
        teacherRepository.findByEmail(data.email),
        teacherRepository.findByTeacherCode(
          data.teacherCode
        ),
      ]);

    if (existingEmail) {
      throw new ApiError(
        409,
        'Teacher email already exists'
      );
    }

    if (existingCode) {
      throw new ApiError(
        409,
        'Teacher code already exists'
      );
    }

    // Validate optional user account
    if (data.userId) {
      const user = await User.findById(data.userId)
        .select('role isActive')
        .lean()
        .exec();

      if (!user) {
        throw new ApiError(
          404,
          'User not found'
        );
      }

      if (user.role !== UserRole.TEACHER) {
        throw new ApiError(
          400,
          'User must have TEACHER role'
        );
      }

      if (!user.isActive) {
        throw new ApiError(
          400,
          'User account is inactive'
        );
      }

      // Prevent duplicate user association
      const linkedTeacher =
        await teacherRepository.findByUserId(
          data.userId
        );

      if (linkedTeacher) {
        throw new ApiError(
          409,
          'User is already linked to another teacher'
        );
      }
    }

    return teacherRepository.create(data);
  },

  // Get all teachers
  async getAllTeachers(query: TeacherQueryInput) {
    return teacherRepository.findAll(query);
  },

  // Get teacher by ID
  async getTeacherById(id: string) {
    const teacher =
      await teacherRepository.findById(id);

    if (!teacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    return teacher;
  },

  // Update teacher
  async updateTeacher(
    id: string,
    data: UpdateTeacherInput
  ) {
    const teacher =
      await teacherRepository.findById(id);

    if (!teacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    // Validate updated email
    if (data.email && data.email !== teacher.email) {
      const existingTeacher =
        await teacherRepository.findByEmail(
          data.email
        );

      if (
        existingTeacher &&
        existingTeacher._id.toString() !==
          teacher._id.toString()
      ) {
        throw new ApiError(
          409,
          'Teacher email already exists'
        );
      }
    }

    const updatedTeacher =
      await teacherRepository.updateById(
        id,
        data
      );

    if (!updatedTeacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    return updatedTeacher;
  },

  // Delete teacher
  async deleteTeacher(id: string) {
    const teacher =
      await teacherRepository.findById(id);

    if (!teacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    // Check assigned courses
    const assignedCourse = await Course.exists({
      teacherId: id,
    });

    if (assignedCourse) {
      throw new ApiError(
        409,
        'Cannot delete teacher with assigned courses'
      );
    }

    const deletedTeacher =
      await teacherRepository.deleteById(id);

    if (!deletedTeacher) {
      throw new ApiError(
        404,
        'Teacher not found'
      );
    }

    return deletedTeacher;
  },
};