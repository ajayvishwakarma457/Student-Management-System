import { ApiError } from '../../../utils/api-error';

import { studentRepository as db } from
  '../../../mocks/student.repository';

import { ensureStudentAdmin } from
  '../../students/services/student.service';

import { studentProfileSchema } from
  '../schemas/student-profile.schema';

// import '@testing-library/jest-dom/vitest';

// import { afterEach } from 'vitest';

// import { cleanup } from '@testing-library/react';

import type {
  StudentProfile,
  StudentProfileInput,
} from '../types/student-profile.types';

// afterEach(() => {
//   cleanup();
// });

function ensureStudentExists(studentId: string) {
  if (!db.students.some(
    (student) => student.id === studentId
  )) {
    throw new ApiError(
      'Student not found.',
      'NOT_FOUND',
      404
    );
  }
}

export const studentProfileService = {
  async getProfile(
    studentId: string
  ): Promise<StudentProfile | null> {
    ensureStudentAdmin();
    ensureStudentExists(studentId);

    const profile = db.profiles.find(
      (item) => item.studentId === studentId
    );

    return profile
      ? structuredClone(profile)
      : null;
  },

  async createProfile(
    studentId: string,
    input: StudentProfileInput
  ): Promise<StudentProfile> {
    ensureStudentAdmin();
    ensureStudentExists(studentId);

    if (db.profiles.some(
      (item) => item.studentId === studentId
    )) {
      throw new ApiError(
        'Student profile already exists.',
        'CONFLICT',
        409
      );
    }

    const data = studentProfileSchema.parse(input);
    const now = new Date().toISOString();

    const profile: StudentProfile = {
      id: crypto.randomUUID(),
      studentId,
      ...data,
      createdAt: now,
      updatedAt: now,
    };

    db.profiles.push(profile);

    return structuredClone(profile);
  },

  async updateProfile(
    studentId: string,
    input: StudentProfileInput
  ): Promise<StudentProfile> {
    ensureStudentAdmin();
    ensureStudentExists(studentId);

    const profile = db.profiles.find(
      (item) => item.studentId === studentId
    );

    if (!profile) {
      throw new ApiError(
        'Student profile not found.',
        'NOT_FOUND',
        404
      );
    }

    const data = studentProfileSchema.parse(input);

    Object.assign(profile, data, {
      updatedAt: new Date().toISOString(),
    });

    return structuredClone(profile);
  },

  async deleteProfile(
    studentId: string
  ): Promise<void> {
    ensureStudentAdmin();
    ensureStudentExists(studentId);

    if (!db.profiles.some(
      (item) => item.studentId === studentId
    )) {
      throw new ApiError(
        'Student profile not found.',
        'NOT_FOUND',
        404
      );
    }

    db.profiles = db.profiles.filter(
      (item) => item.studentId !== studentId
    );
  },
};