import type { FilterQuery, ClientSession } from 'mongoose';

import { StudentProfile } from './student-profile.model.js';

import '../students/student.model.js';

import type {
  IStudentProfile,
} from './student-profile.types.js';

import type {
  CreateStudentProfileInput,
  UpdateStudentProfileInput,
  StudentProfileQueryInput,
} from './student-profile.validation.js';

// Fields to retrieve from the Students collection
const studentFields =
  'studentCode firstName lastName email status';

const profileFields = '_id studentId dateOfBirth gender address guardianName guardianPhone profileImage createdAt updatedAt';

export const studentProfileRepository = {
  // Create student profile
  async create(data: CreateStudentProfileInput, session?: ClientSession) {
    const profile = new StudentProfile(data);
    await profile.save({ session });

    return profile.populate(
      { path: 'studentId', select: studentFields, options: { session } }
    );
  },

  // Get all student profiles
  async findAll(query: StudentProfileQueryInput) {
    const { page, limit, gender } = query;

    const filter: FilterQuery<IStudentProfile> = {};

    // Filter by gender
    if (gender) {
      filter.gender = gender;
    }

    const skip = (page - 1) * limit;

    const [profiles, total] = await Promise.all([
      StudentProfile.find(filter)
        .populate('studentId', studentFields)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .select(profileFields)
      .lean()
        .exec(),

      StudentProfile.countDocuments(filter).exec(),
    ]);

    return {
      profiles,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  },

  // Find profile by profile ID
  async findById(id: string, session?: ClientSession) {
    return StudentProfile.findById(id)
      .session(session ?? null)
      .populate('studentId', studentFields)
      .select(profileFields)
      .lean()
      .exec();
  },

  // Find profile by student ID
  async findByStudentId(studentId: string) {
    return StudentProfile.findOne({
      studentId,
    })
      .populate('studentId', studentFields)
      .select(profileFields)
      .lean()
      .exec();
  },

  // Update student profile
  async updateById(
    id: string,
    data: UpdateStudentProfileInput,
    session?: ClientSession
  ) {
    const update: Record<string, unknown> = {};
    for (const key of ['dateOfBirth', 'gender', 'guardianName', 'guardianPhone', 'profileImage'] as const) {
      if (data[key] !== undefined) update[key] = data[key];
    }
    if (data.address) {
      for (const key of ['street', 'city', 'state', 'country', 'postalCode'] as const) {
        if (data.address[key] !== undefined) update[`address.${key}`] = data.address[key];
      }
    }

    // Avoid an empty database update
    if (Object.keys(update).length === 0) {
      return this.findById(id, session);
    }

    return StudentProfile.findByIdAndUpdate(
      id,
      { $set: update },
      {
        new: true,
        runValidators: true,
        session,
      }
    )
      .populate('studentId', studentFields)
      .select(profileFields)
      .lean()
      .exec();
  },

  // Delete student profile
  async deleteById(id: string, session?: ClientSession) {
    return StudentProfile.findByIdAndDelete(id)
      .session(session ?? null)
      .select(profileFields)
      .lean()
      .exec();
  },

  // Check whether a student already has a profile
  async existsByStudentId(
    studentId: string,
    session?: ClientSession
  ): Promise<boolean> {
    const profile = await StudentProfile.exists({
      studentId,
    }).session(session ?? null);

    return Boolean(profile);
  },
};