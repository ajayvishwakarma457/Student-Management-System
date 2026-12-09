import type { RequestHandler } from 'express';

import { studentProfileService } from './student-profile.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateStudentProfileInput,
  UpdateStudentProfileInput,
  StudentProfileQueryInput,
} from './student-profile.validation.js';

export const studentProfileController = {
  // Create student profile
  createProfile: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateStudentProfileInput;

    const profile =
      await studentProfileService.createProfile(data);

    req.log.info(
      {
        profileId: profile._id,
        studentId: data.studentId,
      },
      'Student profile created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        profile,
        'Student profile created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all student profiles
  getAllProfiles: (async (_req, res) => {
    const query = res.locals.validated
      .query as StudentProfileQueryInput;

    const result =
      await studentProfileService.getAllProfiles(query);

    res.status(200).json(
      new ApiResponse(
        200,
        result,
        'Student profiles retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get profile by profile ID
  getProfileById: (async (_req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    const profile =
      await studentProfileService.getProfileById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        profile,
        'Student profile retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get profile by student ID
  getProfileByStudentId: (async (_req, res) => {
    const { studentId } = res.locals.validated
      .params as { studentId: string };

    const profile =
      await studentProfileService.getProfileByStudentId(
        studentId
      );

    res.status(200).json(
      new ApiResponse(
        200,
        profile,
        'Student profile retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update student profile
  updateProfile: (async (req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    const data = res.locals.validated
      .body as UpdateStudentProfileInput;

    const profile =
      await studentProfileService.updateProfile(
        id,
        data
      );

    req.log.info(
      { profileId: id },
      'Student profile updated successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        profile,
        'Student profile updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete student profile
  deleteProfile: (async (req, res) => {
    const { id } = res.locals.validated
      .params as { id: string };

    await studentProfileService.deleteProfile(id);

    req.log.info(
      { profileId: id },
      'Student profile deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'Student profile deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};