import type { FilterQuery } from 'mongoose';

import { Student } from './student.model.js';

import type { IStudent } from './student.types.js';

import type {
  CreateStudentInput,
  UpdateStudentInput,
  StudentQueryInput,
} from './student.validation.js';

// Escape special regex characters
const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const studentFields = '_id userId studentCode firstName lastName email phone admissionDate status createdAt updatedAt';

export const studentRepository = {
  // Create student
  async create(data: CreateStudentInput) {
    return Student.create(data);
  },

  // Get all students
  async findAll(query: StudentQueryInput) {
    const {
      page,
      limit,
      search,
      status,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<IStudent> = {};

    // Filter by status
    if (status) {
      filter.status = status;
    }

    // Search students
    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        'i'
      );

      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { studentCode: regex },
      ];
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    const direction = sortOrder === 'asc' ? 1 : -1;

    // Execute both queries concurrently
    const [students, total] = await Promise.all([
      Student.find(filter)
        .sort({
          [sortBy]: direction,
          _id: direction,
        })
        .skip(skip)
        .limit(limit)
        .select(studentFields)
      .lean()
        .exec(),

      Student.countDocuments(filter).exec(),
    ]);

    return {
      students,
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

  // Find student by ID
  async findById(id: string) {
    return Student.findById(id)
      .select(studentFields)
      .lean()
      .exec();
  },

  // Find student by email
  async findByEmail(email: string) {
    return Student.findOne({
      email: email.trim().toLowerCase(),
    })
      .select(studentFields)
      .lean()
      .exec();
  },

  // Find student by student code
  async findByStudentCode(studentCode: string) {
    return Student.findOne({
      studentCode: studentCode.trim().toUpperCase(),
    })
      .select(studentFields)
      .lean()
      .exec();
  },

  // Find student by linked user ID
  async findByUserId(userId: string) {
    return Student.findOne({
      userId,
    })
      .select(studentFields)
      .lean()
      .exec();
  },

  // Update student
  async updateById(
    id: string,
    data: UpdateStudentInput
  ) {
    return Student.findByIdAndUpdate(
      id,
      { $set: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.admissionDate !== undefined ? { admissionDate: data.admissionDate } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      } },
      {
        new: true,
        runValidators: true,
      }
    )
      .select(studentFields)
      .lean()
      .exec();
  },

  // Delete student
  async deleteById(id: string) {
    return Student.findByIdAndDelete(id)
      .select(studentFields)
      .lean()
      .exec();
  },

  // Check whether student exists
  async existsById(id: string): Promise<boolean> {
    const student = await Student.exists({
      _id: id,
    });

    return Boolean(student);
  },
};
