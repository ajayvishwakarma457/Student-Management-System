import type { Types } from 'mongoose';
import { StudentProfile } from '../student-profiles/student-profile.model.js';
import type { StudentPortalDetailedProfile } from './student-portal.types.js';

export const studentPortalRepository = {
  async findDetailedProfile(studentId: Types.ObjectId): Promise<StudentPortalDetailedProfile | null> {
    return StudentProfile.findOne({ studentId })
      .select('_id studentId dateOfBirth gender address.street address.city address.state address.country address.postalCode guardianName guardianPhone profileImage createdAt updatedAt')
      .lean().exec();
  },
};
