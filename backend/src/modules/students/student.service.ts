import { studentRepository } from './student.repository.js';

import { ApiError } from '../../utils/api-error.js';

import { User } from '../users/user.model.js';
import { UserRole } from '../../constants/roles.js';

import { StudentProfile } from '../student-profiles/student-profile.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { Attendance } from '../attendance/attendance.model.js';
import { Result } from '../results/result.model.js';

import type {
  CreateStudentInput,
  UpdateStudentInput,
  StudentQueryInput,
} from './student.validation.js';

export const studentService = {
  // Create student
  async createStudent(data: CreateStudentInput) {
    const [existingEmail, existingCode] =
      await Promise.all([
        studentRepository.findByEmail(data.email),

        studentRepository.findByStudentCode(
          data.studentCode
        ),
      ]);

    // Check duplicate email
    if (existingEmail) {
      throw new ApiError(
        409,
        'Student email already exists'
      );
    }

    // Check duplicate student code
    if (existingCode) {
      throw new ApiError(
        409,
        'Student code already exists'
      );
    }

    // Validate optional user account
    if (data.userId) {
      const user = await User.findById(data.userId)
        .select('role isActive')
        .lean()
        .exec();

      if (!user) {
        throw new ApiError(404, 'User not found');
      }

      if (user.role !== UserRole.STUDENT) {
        throw new ApiError(
          400,
          'User must have STUDENT role'
        );
      }

      if (!user.isActive) {
        throw new ApiError(
          400,
          'User account is inactive'
        );
      }

      const linkedStudent =
        await studentRepository.findByUserId(
          data.userId
        );

      if (linkedStudent) {
        throw new ApiError(
          409,
          'User is already linked to another student'
        );
      }
    }

    return studentRepository.create(data);
  },

  // Get all students
  async getAllStudents(query: StudentQueryInput) {
    return studentRepository.findAll(query);
  },

  // Get student by ID
  async getStudentById(id: string) {
    const student =
      await studentRepository.findById(id);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    return student;
  },

  // Update student
  async updateStudent(
    id: string,
    data: UpdateStudentInput
  ) {
    const student =
      await studentRepository.findById(id);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    // Check duplicate email when email changes
    if (data.email && data.email !== student.email) {
      const existingStudent =
        await studentRepository.findByEmail(
          data.email
        );

      if (
        existingStudent &&
        existingStudent._id.toString() !== id
      ) {
        throw new ApiError(
          409,
          'Student email already exists'
        );
      }
    }

    const updatedStudent =
      await studentRepository.updateById(id, data);

    if (!updatedStudent) {
      throw new ApiError(404, 'Student not found');
    }

    return updatedStudent;
  },

  // Delete student
  async deleteStudent(id: string) {
    const student =
      await studentRepository.findById(id);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    // Check dependent records
    const [profile, enrollment, attendance, result] =
      await Promise.all([
        StudentProfile.exists({ studentId: id }),
        Enrollment.exists({ studentId: id }),
        Attendance.exists({ studentId: id }),
        Result.exists({ studentId: id }),
      ]);

    if (profile || enrollment || attendance || result) {
      throw new ApiError(
        409,
        'Cannot delete student with dependent records'
      );
    }

    const deletedStudent =
      await studentRepository.deleteById(id);

    if (!deletedStudent) {
      throw new ApiError(404, 'Student not found');
    }

    return deletedStudent;
  },
};