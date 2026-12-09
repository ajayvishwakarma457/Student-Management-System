import type { FilterQuery } from 'mongoose';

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

export const studentProfileRepository = {
  // Create student profile
  async create(data: CreateStudentProfileInput) {
    const profile = await StudentProfile.create(data);

    return profile.populate(
      'studentId',
      studentFields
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
  async findById(id: string) {
    return StudentProfile.findById(id)
      .populate('studentId', studentFields)
      .lean()
      .exec();
  },

  // Find profile by student ID
  async findByStudentId(studentId: string) {
    return StudentProfile.findOne({
      studentId,
    })
      .populate('studentId', studentFields)
      .lean()
      .exec();
  },

  // Update student profile
  async updateById(
    id: string,
    data: UpdateStudentProfileInput
  ) {
    const { address, ...fields } = data;

    const update: Record<string, unknown> = {
      ...fields,
    };

    // Update individual embedded address fields
    if (address) {
      for (const [key, value] of Object.entries(address)) {
        if (value !== undefined) {
          update[`address.${key}`] = value;
        }
      }
    }

    // Avoid an empty database update
    if (Object.keys(update).length === 0) {
      return this.findById(id);
    }

    return StudentProfile.findByIdAndUpdate(
      id,
      { $set: update },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate('studentId', studentFields)
      .lean()
      .exec();
  },

  // Delete student profile
  async deleteById(id: string) {
    return StudentProfile.findByIdAndDelete(id)
      .lean()
      .exec();
  },

  // Check whether a student already has a profile
  async existsByStudentId(
    studentId: string
  ): Promise<boolean> {
    const profile = await StudentProfile.exists({
      studentId,
    });

    return Boolean(profile);
  },
};