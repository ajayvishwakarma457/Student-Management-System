import type { ClientSession, FilterQuery } from 'mongoose';

import { Subject } from './subject.model.js';

import '../courses/course.model.js';
import '../teachers/teacher.model.js';

import type { ISubject } from './subject.types.js';

import type {
  CreateSubjectInput,
  UpdateSubjectInput,
  SubjectQueryInput,
} from './subject.validation.js';

// Reusable nested population
const subjectPopulation = {
  path: 'courseId',
  select: 'courseCode name teacherId status',
  populate: {
    path: 'teacherId',
    select: 'teacherCode firstName lastName status',
  },
};

// Escape regular expression special characters
const escapeRegex = (value: string): string => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    '\\$&'
  );
};

export const subjectRepository = {
  // Create subject
  async create(data: CreateSubjectInput, session?: ClientSession) {
    const subject = new Subject(data);
    await subject.save({ session });

    await subject.populate({ ...subjectPopulation, options: { session }, populate: { ...subjectPopulation.populate, options: { session } } });

    return subject.toObject();
  },

  // Get all subjects
  async findAll(query: SubjectQueryInput) {
    const {
      page,
      limit,
      search,
      courseId,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<ISubject> = {};

    // Filter by course
    if (courseId) {
      filter.courseId = courseId;
    }

    // Search by name or subject code
    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        'i'
      );

      filter.$or = [
        { name: regex },
        { subjectCode: regex },
      ];
    }

    // Pagination
    const skip = (page - 1) * limit;

    // Sorting
    const direction: 1 | -1 =
      sortOrder === 'asc' ? 1 : -1;

    const sort = {
      [sortBy]: direction,
      _id: direction,
    };

    // Execute both queries concurrently
    const [subjects, total] = await Promise.all([
      Subject.find(filter)
        .populate(subjectPopulation)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      Subject.countDocuments(filter).exec(),
    ]);

    return {
      subjects,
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

  // Get subject by ID
  async findById(id: string, session?: ClientSession) {
    return Subject.findById(id)
      .session(session ?? null)
      .populate({ ...subjectPopulation, options: { session }, populate: { ...subjectPopulation.populate, options: { session } } })
      .lean()
      .exec();
  },

  // Find subject by course and subject code
  async findByCourseAndCode(
    courseId: string,
    subjectCode: string,
    session?: ClientSession
  ) {
    return Subject.findOne({
      courseId,
      subjectCode: subjectCode.trim().toUpperCase(),
    })
      .session(session ?? null)
      .lean()
      .exec();
  },

  // Update subject
  async updateById(
    id: string,
    data: UpdateSubjectInput,
    session?: ClientSession
  ) {
    return Subject.findByIdAndUpdate(
      id,
      { $set: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.credits !== undefined ? { credits: data.credits } : {}),
      } },
      {
        new: true,
        runValidators: true,
        session,
      }
    )
      .populate({ ...subjectPopulation, options: { session }, populate: { ...subjectPopulation.populate, options: { session } } })
      .lean()
      .exec();
  },

  // Delete subject
  async deleteById(id: string, session?: ClientSession) {
    return Subject.findByIdAndDelete(id)
      .session(session ?? null)
      .lean()
      .exec();
  },

  // Check subject existence
  async existsById(id: string): Promise<boolean> {
    const subject = await Subject.exists({
      _id: id,
    });

    return Boolean(subject);
  },
};
