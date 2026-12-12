import { Types } from 'mongoose';

import type { FilterQuery, ClientSession } from 'mongoose';

import { Attendance } from './attendance.model.js';

import '../students/student.model.js';
import '../subjects/subject.model.js';
import '../courses/course.model.js';
import '../teachers/teacher.model.js';

import { AttendanceStatus } from './attendance.types.js';

import type { IAttendance } from './attendance.types.js';

import type {
  CreateAttendanceInput,
  UpdateAttendanceInput,
  AttendanceQueryInput,
  AttendanceSummaryQueryInput,
} from './attendance.validation.js';

// Attendance summary response type
interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  attendancePercentage: number | null;
}

// Reusable population configuration
const attendancePopulation = [
  {
    path: 'studentId',
    select: 'studentCode firstName lastName status',
  },
  {
    path: 'subjectId',
    select: 'subjectCode name courseId credits',
    populate: {
      path: 'courseId',
      select: 'courseCode name teacherId status',
      populate: {
        path: 'teacherId',
        select: 'teacherCode firstName lastName',
      },
    },
  },
];

// Reusable date-range filter
const buildDateFilter = (
  fromDate?: Date,
  toDate?: Date
): FilterQuery<IAttendance> => {
  if (!fromDate && !toDate) {
    return {};
  }

  return {
    date: {
      ...(fromDate && { $gte: fromDate }),
      ...(toDate && { $lte: toDate }),
    },
  };
};

export const attendanceRepository = {
  // Create attendance
  async create(data: CreateAttendanceInput, session?: ClientSession) {
    const attendance = new Attendance(data);
    await attendance.save({ session });

    for (const item of attendancePopulation) await attendance.populate({ ...item, options: { session } });

    return attendance.toObject();
  },

  // Get all attendance records
  async findAll(query: AttendanceQueryInput) {
    const {
      page,
      limit,
      studentId,
      subjectId,
      status,
      fromDate,
      toDate,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<IAttendance> = {
      ...buildDateFilter(fromDate, toDate),
    };

    if (studentId) {
      filter.studentId = studentId;
    }

    if (subjectId) {
      filter.subjectId = subjectId;
    }

    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const direction: 1 | -1 =
      sortOrder === 'asc' ? 1 : -1;

    const sort = {
      [sortBy]: direction,
      _id: direction,
    };

    const [attendance, total] = await Promise.all([
      Attendance.find(filter)
        .populate(attendancePopulation)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      Attendance.countDocuments(filter).exec(),
    ]);

    return {
      attendance,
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

  // Get attendance by ID
  async findById(id: string, session?: ClientSession) {
    const doc = await Attendance.findById(id).session(session ?? null).exec();
    if (!doc) return null;
    for (const item of attendancePopulation) await doc.populate({ ...item, options: { session } });
    return doc.toObject();
  },

  // Check existing daily attendance
  async findByStudentSubjectAndDate(
    studentId: string,
    subjectId: string,
    date: Date, session?: ClientSession
  ) {
    return Attendance.findOne({
      studentId,
      subjectId,
      date,
    }).session(session ?? null)
      .lean()
      .exec();
  },

  // Get attendance belonging to a student
  async findByStudentId(
    studentId: string,
    query: AttendanceQueryInput
  ) {
    return this.findAll({
      ...query,
      studentId,
    });
  },

  // Get attendance belonging to a subject
  async findBySubjectId(
    subjectId: string,
    query: AttendanceQueryInput
  ) {
    return this.findAll({
      ...query,
      subjectId,
    });
  },

  // Update attendance
  async updateById(
    id: string,
    data: UpdateAttendanceInput
  ) {
    return Attendance.findByIdAndUpdate(
      id,
      {
        $set: data,
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate(attendancePopulation.map(item => ({ ...item, ordered: true })))
      .lean()
      .exec();
  },

  // Delete attendance
  async deleteById(id: string, session?: ClientSession) {
    return Attendance.findByIdAndDelete(id).session(session ?? null)
      .lean()
      .exec();
  },

  // Calculate student attendance summary
  async getStudentSummary(
    studentId: string,
    query: AttendanceSummaryQueryInput
  ): Promise<AttendanceSummary> {
    const match = {
      studentId: new Types.ObjectId(studentId),

      ...(query.subjectId && {
        subjectId: new Types.ObjectId(query.subjectId),
      }),

      ...buildDateFilter(
        query.fromDate,
        query.toDate
      ),
    };

    const [summary] =
      await Attendance.aggregate<AttendanceSummary>([
        // Stage 1: Filter matching records
        {
          $match: match,
        },

        // Stage 2: Calculate attendance counts
        {
          $group: {
            _id: null,

            total: {
              $sum: 1,
            },

            present: {
              $sum: {
                $cond: [
                  {
                    $eq: [
                      '$status',
                      AttendanceStatus.PRESENT,
                    ],
                  },
                  1,
                  0,
                ],
              },
            },

            absent: {
              $sum: {
                $cond: [
                  {
                    $eq: [
                      '$status',
                      AttendanceStatus.ABSENT,
                    ],
                  },
                  1,
                  0,
                ],
              },
            },

            late: {
              $sum: {
                $cond: [
                  {
                    $eq: [
                      '$status',
                      AttendanceStatus.LATE,
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },

        // Stage 3: Format response and calculate percentage
        {
          $project: {
            _id: 0,
            total: 1,
            present: 1,
            absent: 1,
            late: 1,

            attendancePercentage: {
              $cond: [
                { $gt: ['$total', 0] },
                {
                  $round: [
                    {
                      $multiply: [
                        {
                          $divide: [
                            {
                              $add: [
                                '$present',
                                '$late',
                              ],
                            },
                            '$total',
                          ],
                        },
                        100,
                      ],
                    },
                    2,
                  ],
                },
                null,
              ],
            },
          },
        },
      ]).exec();

    // Handle empty aggregation results
    return summary ?? {
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      attendancePercentage: null,
    };
  },

  // Check student attendance dependencies
  async existsByStudentId(
    studentId: string
  ): Promise<boolean> {
    const attendance = await Attendance.exists({
      studentId,
    });

    return Boolean(attendance);
  },

  // Check subject attendance dependencies
  async existsBySubjectId(
    subjectId: string
  ): Promise<boolean> {
    const attendance = await Attendance.exists({
      subjectId,
    });

    return Boolean(attendance);
  },
};