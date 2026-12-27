
import { Student } from '../students/student.model.js';
import { Teacher } from '../teachers/teacher.model.js';
import { Course } from '../courses/course.model.js';
import { Subject } from '../subjects/subject.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { Attendance } from '../attendance/attendance.model.js';
import { Exam } from '../exams/exam.model.js';
import { Result } from '../results/result.model.js';
import { AuditLog } from '../audit-logs/audit-log.model.js';

import { EnrollmentStatus } from '../enrollments/enrollment.types.js';
import { AttendanceStatus } from '../attendance/attendance.types.js';
import { ResultStatus } from '../results/result.types.js';

import type {
  DashboardSummary,
  DashboardActivityType,
  MonthlyEnrollment,
  StudentDistribution,
  AttendanceOverview,
  ExamPerformance,
  RecentStudent,
  UpcomingExam,
} from './dashboard.types.js';

const QUERY_TIMEOUT_MS = 5000;
const TIMEZONE = 'Asia/Kolkata';

interface AttendanceGroup {
  _id: AttendanceStatus;
  count: number;
}

interface DashboardAuditRecord {
  id: string;
  action: string;
  resourceType: DashboardActivityType;
  createdAt: string;
}

export const dashboardRepository = {
  // 1. Dashboard summary counts
  async getSummaryCounts(): Promise<
    Omit<DashboardSummary, 'attendanceRate'>
  > {
    const [
      totalStudents,
      totalTeachers,
      totalCourses,
      totalSubjects,
      activeEnrollments,
    ] = await Promise.all([
      Student.countDocuments({})
        .maxTimeMS(QUERY_TIMEOUT_MS)
        .exec(),

      Teacher.countDocuments({})
        .maxTimeMS(QUERY_TIMEOUT_MS)
        .exec(),

      Course.countDocuments({})
        .maxTimeMS(QUERY_TIMEOUT_MS)
        .exec(),

      Subject.countDocuments({})
        .maxTimeMS(QUERY_TIMEOUT_MS)
        .exec(),

      Enrollment.countDocuments({
        status: EnrollmentStatus.ACTIVE,
      })
        .maxTimeMS(QUERY_TIMEOUT_MS)
        .exec(),
    ]);

    return {
      totalStudents,
      totalTeachers,
      totalCourses,
      totalSubjects,
      activeEnrollments,
    };
  },

  // 2. Monthly enrollments
  async getMonthlyEnrollments(
    fromDate: Date,
    toDate: Date
  ): Promise<MonthlyEnrollment[]> {
    return Enrollment.aggregate<MonthlyEnrollment>([
      {
        $match: {
          enrollmentDate: {
            $gte: fromDate,
            $lt: toDate,
          },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m',
              date: '$enrollmentDate',
              timezone: TIMEZONE,
            },
          },
          enrollments: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
      {
        $project: {
          _id: 0,
          month: '$_id',
          enrollments: 1,
        },
      },
    ])
      .option({ maxTimeMS: QUERY_TIMEOUT_MS })
      .exec();
  },

  // 3. Course-wise active student enrollments
  async getStudentDistribution():
    Promise<StudentDistribution[]> {
    return Enrollment.aggregate<StudentDistribution>([
      {
        $match: {
          status: EnrollmentStatus.ACTIVE,
        },
      },
      {
        $group: {
          _id: '$courseId',
          value: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: Course.collection.name,
          localField: '_id',
          foreignField: '_id',
          as: 'course',
        },
      },
      {
        $unwind: '$course',
      },
      {
        $sort: {
          value: -1,
          _id: 1,
        },
      },
      {
        $project: {
          _id: 0,
          name: '$course.name',
          value: 1,
        },
      },
    ])
      .option({ maxTimeMS: QUERY_TIMEOUT_MS })
      .exec();
  },

  // 4. Overall attendance counts
  async getAttendanceOverview():
    Promise<AttendanceOverview> {
    const records =
      await Attendance.aggregate<AttendanceGroup>([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ])
        .option({ maxTimeMS: QUERY_TIMEOUT_MS })
        .exec();

    const attendance: AttendanceOverview = {
      present: 0,
      absent: 0,
      late: 0,
    };

    for (const record of records) {
      switch (record._id) {
        case AttendanceStatus.PRESENT:
          attendance.present = record.count;
          break;

        case AttendanceStatus.ABSENT:
          attendance.absent = record.count;
          break;

        case AttendanceStatus.LATE:
          attendance.late = record.count;
          break;
      }
    }

    return attendance;
  },

  // 5. Subject-wise examination performance
  async getExamPerformance():
    Promise<ExamPerformance[]> {
    return Result.aggregate<ExamPerformance>([
      {
        $group: {
          _id: '$examId',

          passed: {
            $sum: {
              $cond: [
                { $eq: ['$status', ResultStatus.PASS] },
                1,
                0,
              ],
            },
          },

          failed: {
            $sum: {
              $cond: [
                { $eq: ['$status', ResultStatus.FAIL] },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $lookup: {
          from: Exam.collection.name,
          localField: '_id',
          foreignField: '_id',
          as: 'exam',
        },
      },
      {
        $unwind: '$exam',
      },
      {
        $group: {
          _id: '$exam.subjectId',
          passed: { $sum: '$passed' },
          failed: { $sum: '$failed' },
        },
      },
      {
        $lookup: {
          from: Subject.collection.name,
          localField: '_id',
          foreignField: '_id',
          as: 'subject',
        },
      },
      {
        $unwind: '$subject',
      },
      {
        $sort: {
          'subject.name': 1,
          _id: 1,
        },
      },
      {
        $project: {
          _id: 0,
          subject: '$subject.name',
          passed: 1,
          failed: 1,
        },
      },
    ])
      .option({ maxTimeMS: QUERY_TIMEOUT_MS })
      .exec();
  },

  // 6. Recently registered students
  async getRecentStudents(
    limit = 5
  ): Promise<RecentStudent[]> {
    return Student.aggregate<RecentStudent>([
      {
        $sort: {
          createdAt: -1,
          _id: -1,
        },
      },
      {
        $limit: limit,
      },
      {
        $lookup: {
          from: Enrollment.collection.name,
          let: { studentId: '$_id' },
          pipeline: [
            {
              $match: {
                status: EnrollmentStatus.ACTIVE,
                $expr: {
                  $eq: ['$studentId', '$$studentId'],
                },
              },
            },
            {
              $lookup: {
                from: Course.collection.name,
                localField: 'courseId',
                foreignField: '_id',
                as: 'course',
              },
            },
            {
              $unwind: '$course',
            },
            {
              $sort: {
                'course.name': 1,
                _id: 1,
              },
            },
            {
              $project: {
                _id: 0,
                name: '$course.name',
              },
            },
          ],
          as: 'courses',
        },
      },
      {
        $project: {
          _id: 0,
          id: '$studentCode',

          name: {
            $concat: ['$firstName', ' ', '$lastName'],
          },

          course: {
            $cond: [
              { $gt: [{ $size: '$courses' }, 0] },
              {
                $reduce: {
                  input: '$courses.name',
                  initialValue: '',
                  in: {
                    $cond: [
                      { $eq: ['$$value', ''] },
                      '$$this',
                      {
                        $concat: [
                          '$$value',
                          ', ',
                          '$$this',
                        ],
                      },
                    ],
                  },
                },
              },
              'Not enrolled',
            ],
          },

          status: 1,

          registeredAt: {
            $dateToString: {
              date: '$createdAt',
              format: '%Y-%m-%d',
              timezone: TIMEZONE,
            },
          },
        },
      },
    ])
      .option({ maxTimeMS: QUERY_TIMEOUT_MS })
      .exec();
  },

  // 7. Upcoming examinations
  async getUpcomingExams(
    currentDate: Date,
    limit = 5
  ): Promise<UpcomingExam[]> {
    return Exam.aggregate<UpcomingExam>([
      {
        $match: {
          examDate: {
            $gte: currentDate,
          },
        },
      },
      {
        $sort: {
          examDate: 1,
          _id: 1,
        },
      },
      {
        $lookup: {
          from: Subject.collection.name,
          localField: 'subjectId',
          foreignField: '_id',
          as: 'subject',
        },
      },
      {
        $unwind: '$subject',
      },
      {
        $limit: limit,
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          name: 1,
          subject: '$subject.name',
          date: {
            $dateToString: {
              date: '$examDate',
              format: '%Y-%m-%d',
              timezone: TIMEZONE,
            },
          },
        },
      },
    ])
      .option({ maxTimeMS: QUERY_TIMEOUT_MS })
      .exec();
  },

  // 8. Recent successful academic activities
  async getRecentActivities(
    limit = 5
  ): Promise<DashboardAuditRecord[]> {
    return AuditLog.aggregate<DashboardAuditRecord>([
      {
        $match: {
          outcome: 'SUCCESS',
          resourceType: {
            $in: [
              'STUDENT',
              'COURSE',
              'EXAM',
              'ENROLLMENT',
            ],
          },
        },
      },
      {
        $sort: {
          createdAt: -1,
          _id: -1,
        },
      },
      {
        $limit: limit,
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          action: 1,
          resourceType: 1,
          createdAt: {
            $dateToString: {
              date: '$createdAt',
              format: '%Y-%m-%dT%H:%M:%S.%LZ',
              timezone: 'UTC',
            },
          },
        },
      },
    ])
      .option({ maxTimeMS: QUERY_TIMEOUT_MS })
      .exec();
  },
};
