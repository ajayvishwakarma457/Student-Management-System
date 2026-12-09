import type { FilterQuery } from 'mongoose';

import { Course } from './course.model.js';

import '../teachers/teacher.model.js';

import type { ICourse } from './course.types.js';

import type {
  CreateCourseInput,
  UpdateCourseInput,
  CourseQueryInput,
} from './course.validation.js';

// Escape special regular expression characters
const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Allowed teacher fields
const teacherFields =
  'teacherCode firstName lastName qualification specialization status';

export const courseRepository = {
  // Create course
  async create(data: CreateCourseInput) {
    const course = await Course.create(data);

    return course.populate(
      'teacherId',
      teacherFields
    );
  },

  // Get all courses
  async findAll(query: CourseQueryInput) {
    const {
      page,
      limit,
      search,
      status,
      teacherId,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<ICourse> = {};

    // Filter by course status
    if (status) {
      filter.status = status;
    }

    // Filter by assigned teacher
    if (teacherId) {
      filter.teacherId = teacherId;
    }

    // Search courses
    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        'i'
      );

      filter.$or = [
        { courseCode: regex },
        { name: regex },
        { description: regex },
      ];
    }

    // Pagination
    const skip = (page - 1) * limit;

    // Sorting
    const direction = sortOrder === 'asc' ? 1 : -1;

    // Execute independent queries concurrently
    const [courses, total] = await Promise.all([
      Course.find(filter)
        .populate('teacherId', teacherFields)
        .sort({
          [sortBy]: direction,
          _id: direction,
        })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      Course.countDocuments(filter).exec(),
    ]);

    return {
      courses,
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

  // Find course by ID
  async findById(id: string) {
    return Course.findById(id)
      .populate('teacherId', teacherFields)
      .lean()
      .exec();
  },

  // Find course by unique code
  async findByCourseCode(courseCode: string) {
    return Course.findOne({
      courseCode: courseCode.trim().toUpperCase(),
    })
      .lean()
      .exec();
  },

  // Get paginated courses assigned to a teacher
  async findByTeacherId(
    teacherId: string,
    query: CourseQueryInput
  ) {
    return this.findAll({
      ...query,
      teacherId,
    });
  },

  // Update course
  async updateById(
    id: string,
    data: UpdateCourseInput
  ) {
    return Course.findByIdAndUpdate(
      id,
      { $set: data },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate('teacherId', teacherFields)
      .lean()
      .exec();
  },

  // Delete course
  async deleteById(id: string) {
    return Course.findByIdAndDelete(id)
      .lean()
      .exec();
  },

  // Check course existence
  async existsById(id: string): Promise<boolean> {
    const course = await Course.exists({
      _id: id,
    });

    return Boolean(course);
  },

  // Check whether teacher has assigned courses
  async existsByTeacherId(
    teacherId: string
  ): Promise<boolean> {
    const course = await Course.exists({
      teacherId,
    });

    return Boolean(course);
  },
};