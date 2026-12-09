import type { FilterQuery } from 'mongoose';

import { Teacher } from './teacher.model.js';

import '../users/user.model.js';

import type { ITeacher } from './teacher.types.js';

import type {
  CreateTeacherInput,
  UpdateTeacherInput,
  TeacherQueryInput,
} from './teacher.validation.js';

// Escape special regular expression characters
const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Allowed user account fields
const userFields = 'name email role isActive';

export const teacherRepository = {
  // Create teacher
  async create(data: CreateTeacherInput) {
    const teacher = await Teacher.create(data);

    return teacher.populate('userId', userFields);
  },

  // Get all teachers
  async findAll(query: TeacherQueryInput) {
    const {
      page,
      limit,
      search,
      status,
      specialization,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<ITeacher> = {};

    // Filter by status
    if (status) {
      filter.status = status;
    }

    // Filter by specialization
    if (specialization) {
      filter.specialization = new RegExp(
        `^${escapeRegex(specialization)}$`,
        'i'
      );
    }

    // Search teachers
    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        'i'
      );

      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { teacherCode: regex },
        { qualification: regex },
        { specialization: regex },
      ];
    }

    // Pagination
    const skip = (page - 1) * limit;

    // Sorting
    const direction = sortOrder === 'asc' ? 1 : -1;

    // Execute independent queries concurrently
    const [teachers, total] = await Promise.all([
      Teacher.find(filter)
        .populate('userId', userFields)
        .sort({
          [sortBy]: direction,
          _id: direction,
        })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      Teacher.countDocuments(filter).exec(),
    ]);

    return {
      teachers,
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

  // Find teacher by ID
  async findById(id: string) {
    return Teacher.findById(id)
      .populate('userId', userFields)
      .lean()
      .exec();
  },

  // Find teacher by email
  async findByEmail(email: string) {
    return Teacher.findOne({
      email: email.trim().toLowerCase(),
    })
      .lean()
      .exec();
  },

  // Find teacher by teacher code
  async findByTeacherCode(teacherCode: string) {
    return Teacher.findOne({
      teacherCode: teacherCode.trim().toUpperCase(),
    })
      .lean()
      .exec();
  },

  // Find teacher by user ID
  async findByUserId(userId: string) {
    return Teacher.findOne({ userId })
      .lean()
      .exec();
  },

  // Update teacher
  async updateById(
    id: string,
    data: UpdateTeacherInput
  ) {
    return Teacher.findByIdAndUpdate(
      id,
      { $set: data },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate('userId', userFields)
      .lean()
      .exec();
  },

  // Delete teacher
  async deleteById(id: string) {
    return Teacher.findByIdAndDelete(id)
      .lean()
      .exec();
  },

  // Check teacher existence
  async existsById(id: string): Promise<boolean> {
    const teacher = await Teacher.exists({
      _id: id,
    });

    return Boolean(teacher);
  },
};