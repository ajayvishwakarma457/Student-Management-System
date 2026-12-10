import type { AuthUser } from '../auth/auth.types.js';
import { getStudentByUserId } from '../../utils/resource-ownership.js';
import { ApiError } from '../../utils/api-error.js';
import { studentPortalRepository } from './student-portal.repository.js';
import type { StudentPortalProfile } from './student-portal.types.js';

export const studentPortalService = {
  async getProfile(user: AuthUser): Promise<StudentPortalProfile> {
    const student = await getStudentByUserId(user);
    return {
      _id: student._id,
      studentCode: student.studentCode,
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      ...(student.phone !== undefined ? { phone: student.phone } : {}),
      admissionDate: student.admissionDate,
      status: student.status,
      createdAt: student.createdAt,
      updatedAt: student.updatedAt,
    };
  },

  async getDetailedProfile(user: AuthUser) {
    const student = await getStudentByUserId(user);
    const profile = await studentPortalRepository.findDetailedProfile(student._id);
    if (!profile) throw new ApiError(404, 'Student profile not found');
    return profile;
  },
};
