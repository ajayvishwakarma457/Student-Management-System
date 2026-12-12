import type { FilterQuery, ClientSession } from 'mongoose';

import { Enrollment } from './enrollment.model.js';

import '../students/student.model.js';
import '../courses/course.model.js';
import '../teachers/teacher.model.js';

import type { IEnrollment } from './enrollment.types.js';

import type { EnrollmentStatus } from './enrollment.types.js';

import type {
  CreateEnrollmentInput,
  EnrollmentQueryInput,
} from './enrollment.validation.js';

// Reusable population configuration
const enrollmentPopulation = [
  {
    path: 'studentId',
    select: 'studentCode firstName lastName email status',
  },
  {
    path: 'courseId',
    select: 'courseCode name durationInMonths status teacherId',
    populate: {
      path: 'teacherId',
      select: 'teacherCode firstName lastName',
    },
  },
];

export const enrollmentRepository = {
  // Create enrollment
  async create(data: CreateEnrollmentInput, session?: ClientSession) {
    const enrollment = new Enrollment(data);
    await enrollment.save({ session });

    for (const population of enrollmentPopulation) {
      await enrollment.populate({ ...population, options: { session } });
    }

    return enrollment.toObject();
  },

  // Get all enrollments
  async findAll(query: EnrollmentQueryInput) {
    const {
      page,
      limit,
      studentId,
      courseId,
      status,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<IEnrollment> = {};

    // Filter by student
    if (studentId) {
      filter.studentId = studentId;
    }

    // Filter by course
    if (courseId) {
      filter.courseId = courseId;
    }

    // Filter by status
    if (status) {
      filter.status = status;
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

    // Execute database queries concurrently
    const [enrollments, total] = await Promise.all([
      Enrollment.find(filter)
        .populate(enrollmentPopulation)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      Enrollment.countDocuments(filter).exec(),
    ]);

    return {
      enrollments,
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

  // Get enrollment by ID
  async findById(id: string, session?: ClientSession) {
    const query = Enrollment.findById(id).session(session ?? null);
    if (!session) return query.populate(enrollmentPopulation).lean().exec();
    const doc = await query.exec();
    if (!doc) return null;
    for (const pop of enrollmentPopulation) await doc.populate({ ...pop, options: { session } });
    return doc.toObject();
  },

  // Find enrollment by student and course
  async findByStudentAndCourse(
    studentId: string,
    courseId: string, session?: ClientSession
  ) {
    return Enrollment.findOne({
      studentId,
      courseId,
    }).session(session ?? null)
      .lean()
      .exec();
  },

  // Get all enrollments belonging to a student
  async findByStudentId(
    studentId: string,
    query: EnrollmentQueryInput
  ) {
    return this.findAll({
      ...query,
      studentId,
    });
  },

  // Get all enrollments belonging to a course
  async findByCourseId(
    courseId: string,
    query: EnrollmentQueryInput
  ) {
    return this.findAll({
      ...query,
      courseId,
    });
  },

  // Conditionally update enrollment status
  async updateStatus(
    id: string,
    expectedStatus: EnrollmentStatus,
    newStatus: EnrollmentStatus, session?: ClientSession
  ) {
    const doc = await Enrollment.findOneAndUpdate(
      {
        _id: id,
        status: expectedStatus,
      },
      {
        $set: {
          status: newStatus,
        },
      },
      {
        new: true,
        runValidators: true, session,
      }
    )
      .exec();
    if (!doc) return null;
    for (const pop of enrollmentPopulation) await doc.populate({ ...pop, options: { session } });
    return doc.toObject();
  },

  // Delete enrollment
  async deleteById(id: string) {
    return Enrollment.findByIdAndDelete(id)
      .lean()
      .exec();
  },

  // Check enrollment existence
  async existsById(id: string, session?: ClientSession): Promise<boolean> {
    const enrollment = await Enrollment.exists({
      _id: id,
    }).session(session ?? null).exec();

    return Boolean(enrollment);
  },

  // Check student enrollment dependencies
  async existsByStudentId(
    studentId: string
  ): Promise<boolean> {
    const enrollment = await Enrollment.exists({
      studentId,
    });

    return Boolean(enrollment);
  },

  // Check course enrollment dependencies
  async existsByCourseId(
    courseId: string
  ): Promise<boolean> {
    const enrollment = await Enrollment.exists({
      courseId,
    });

    return Boolean(enrollment);
  },
};