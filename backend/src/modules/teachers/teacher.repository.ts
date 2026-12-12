import type { FilterQuery, ClientSession } from 'mongoose';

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
  async create(data: CreateTeacherInput, session?: ClientSession) {
    const teacher = new Teacher(data);
    await teacher.save({ session });

    return teacher.populate({ path: 'userId', select: userFields, options: { session } });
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
  async findById(id: string, session?: ClientSession) {
    return Teacher.findById(id)
      .populate('userId', userFields)
      .session(session ?? null)
      .lean()
      .exec();
  },

  // Find teacher by email
  async findByEmail(email: string, session?: ClientSession) {
    return Teacher.findOne({
      email: email.trim().toLowerCase(),
    })
      .session(session ?? null)
      .lean()
      .exec();
  },

  // Find teacher by teacher code
  async findByTeacherCode(teacherCode: string, session?: ClientSession) {
    return Teacher.findOne({
      teacherCode: teacherCode.trim().toUpperCase(),
    })
      .session(session ?? null)
      .lean()
      .exec();
  },

  // Find teacher by user ID
  async findByUserId(userId: string, session?: ClientSession) {
    return Teacher.findOne({ userId })
      .session(session ?? null)
      .lean()
      .exec();
  },

  // Update teacher
  async updateById(
    id: string,
    data: UpdateTeacherInput, session?: ClientSession
  ) {
    return Teacher.findByIdAndUpdate(
      id,
      { $set: Object.fromEntries((['firstName', 'lastName', 'email', 'phone', 'qualification', 'specialization', 'status'] as const).filter(key => data[key] !== undefined).map(key => [key, data[key]])) },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate('userId', userFields)
      .session(session ?? null)
      .lean()
      .exec();
  },

  // Delete teacher
  async deleteById(id: string, session?: ClientSession) {
    return Teacher.findByIdAndDelete(id)
      .session(session ?? null)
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
