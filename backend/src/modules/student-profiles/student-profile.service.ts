import { studentProfileRepository } from './student-profile.repository.js';

import { studentRepository } from '../students/student.repository.js';

import { StudentStatus } from '../students/student.types.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateStudentProfileInput,
  UpdateStudentProfileInput,
  StudentProfileQueryInput,
} from './student-profile.validation.js';

export const studentProfileService = {
  // Create student profile
  async createProfile(data: CreateStudentProfileInput) {
    // Validate student existence
    const student = await studentRepository.findById(
      data.studentId
    );

    if (!student) {
      throw new ApiError(
        404,
        'Student not found'
      );
    }

    // Check student status
    if (student.status !== StudentStatus.ACTIVE) {
      throw new ApiError(
        400,
        'Cannot create profile for an inactive student'
      );
    }

    // Check whether profile already exists
    const profileExists =
      await studentProfileRepository.existsByStudentId(
        data.studentId
      );

    if (profileExists) {
      throw new ApiError(
        409,
        'Student profile already exists'
      );
    }

    // Create profile
    return studentProfileRepository.create(data);
  },

  // Get all profiles
  async getAllProfiles(query: StudentProfileQueryInput) {
    return studentProfileRepository.findAll(query);
  },

  // Get profile by profile ID
  async getProfileById(id: string) {
    const profile =
      await studentProfileRepository.findById(id);

    if (!profile) {
      throw new ApiError(
        404,
        'Student profile not found'
      );
    }

    return profile;
  },

  // Get profile by student ID
  async getProfileByStudentId(studentId: string) {
    const profile =
      await studentProfileRepository.findByStudentId(
        studentId
      );

    if (!profile) {
      throw new ApiError(
        404,
        'Student profile not found'
      );
    }

    return profile;
  },

  // Update student profile
  async updateProfile(
    id: string,
    data: UpdateStudentProfileInput
  ) {
    const profile =
      await studentProfileRepository.updateById(
        id,
        data
      );

    if (!profile) {
      throw new ApiError(
        404,
        'Student profile not found'
      );
    }

    return profile;
  },

  // Delete student profile
  async deleteProfile(id: string) {
    const profile =
      await studentProfileRepository.deleteById(id);

    if (!profile) {
      throw new ApiError(
        404,
        'Student profile not found'
      );
    }

    return profile;
  },
};