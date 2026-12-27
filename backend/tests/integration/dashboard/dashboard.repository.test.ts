
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { dashboardRepository } from '../../../src/modules/dashboard/dashboard.repository.js';

import { Student } from '../../../src/modules/students/student.model.js';
import { Teacher } from '../../../src/modules/teachers/teacher.model.js';
import { Course } from '../../../src/modules/courses/course.model.js';
import { Subject } from '../../../src/modules/subjects/subject.model.js';
import { Enrollment } from '../../../src/modules/enrollments/enrollment.model.js';
import { Attendance } from '../../../src/modules/attendance/attendance.model.js';
import { Exam } from '../../../src/modules/exams/exam.model.js';
import { Result } from '../../../src/modules/results/result.model.js';
import { AuditLog } from '../../../src/modules/audit-logs/audit-log.model.js';

import { StudentStatus } from '../../../src/modules/students/student.types.js';
import { TeacherStatus } from '../../../src/modules/teachers/teacher.types.js';
import { CourseStatus } from '../../../src/modules/courses/course.types.js';
import { EnrollmentStatus } from '../../../src/modules/enrollments/enrollment.types.js';
import { AttendanceStatus } from '../../../src/modules/attendance/attendance.types.js';
import {
  ResultGrade,
  ResultStatus,
} from '../../../src/modules/results/result.types.js';

const NOW = new Date('2026-12-27T10:00:00.000Z');

let mongoServer: MongoMemoryServer | undefined;

describe('Dashboard Repository Integration', () => {
  beforeAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      throw new Error(
        'Unexpected existing MongoDB connection'
      );
    }

    // Start an isolated temporary MongoDB instance.
    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri(), {
      dbName: 'sms_dashboard_integration',
    });

    // Teacher
    const teacher = await Teacher.create({
      teacherCode: 'T001',
      firstName: 'Amit',
      lastName: 'Sharma',
      email: 'teacher@example.test',
      qualification: 'M.Tech',
      status: TeacherStatus.ACTIVE,
    });

    // Students
    const student1 = await Student.create({
      studentCode: 'ST001',
      firstName: 'Rahul',
      lastName: 'Sharma',
      email: 'student1@example.test',
      status: StudentStatus.ACTIVE,
      createdAt: new Date('2026-12-20T00:00:00Z'),
    });

    const student2 = await Student.create({
      studentCode: 'ST002',
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'student2@example.test',
      status: StudentStatus.ACTIVE,
      createdAt: new Date('2026-12-21T00:00:00Z'),
    });

    await Student.create({
      studentCode: 'ST003',
      firstName: 'Test',
      lastName: 'Student',
      email: 'student3@example.test',
      status: StudentStatus.ACTIVE,
      createdAt: new Date('2026-12-22T00:00:00Z'),
    });

    // Courses
    const course1 = await Course.create({
      courseCode: 'CS001',
      name: 'Computer Science',
      teacherId: teacher._id,
      durationInMonths: 12,
      status: CourseStatus.ACTIVE,
    });

    const course2 = await Course.create({
      courseCode: 'IT001',
      name: 'Information Technology',
      teacherId: teacher._id,
      durationInMonths: 12,
      status: CourseStatus.ACTIVE,
    });

    // Subjects
    const subject1 = await Subject.create({
      subjectCode: 'MATH001',
      name: 'Mathematics',
      courseId: course1._id,
      credits: 4,
    });

    const subject2 = await Subject.create({
      subjectCode: 'PROG001',
      name: 'Programming',
      courseId: course2._id,
      credits: 4,
    });

    // Enrollments
    await Enrollment.create([
      {
        studentId: student1._id,
        courseId: course1._id,
        enrollmentDate: new Date(
          '2025-12-31T18:30:00Z'
        ),
        status: EnrollmentStatus.ACTIVE,
      },
      {
        studentId: student1._id,
        courseId: course2._id,
        enrollmentDate: new Date(
          '2026-06-10T00:00:00Z'
        ),
        status: EnrollmentStatus.ACTIVE,
      },
      {
        studentId: student2._id,
        courseId: course1._id,
        enrollmentDate: new Date(
          '2026-06-15T00:00:00Z'
        ),
        status: EnrollmentStatus.ACTIVE,
      },
      {
        studentId: student2._id,
        courseId: course2._id,
        enrollmentDate: new Date(
          '2026-07-15T00:00:00Z'
        ),
        status: EnrollmentStatus.COMPLETED,
      },
    ]);

    // Attendance
    await Attendance.create([
      {
        studentId: student1._id,
        subjectId: subject1._id,
        date: new Date('2026-12-21'),
        status: AttendanceStatus.PRESENT,
      },
      {
        studentId: student2._id,
        subjectId: subject1._id,
        date: new Date('2026-12-21'),
        status: AttendanceStatus.ABSENT,
      },
      {
        studentId: student1._id,
        subjectId: subject1._id,
        date: new Date('2026-12-22'),
        status: AttendanceStatus.LATE,
      },
    ]);

    // Completed examination
    const completedExam = await Exam.create({
      subjectId: subject1._id,
      name: 'Mathematics Examination',
      examDate: new Date('2026-12-15T09:00:00Z'),
      totalMarks: 100,
      passingMarks: 40,
    });

    // Upcoming examination
    await Exam.create({
      subjectId: subject2._id,
      name: 'Programming Examination',
      examDate: new Date('2027-01-15T09:00:00Z'),
      totalMarks: 100,
      passingMarks: 40,
    });

    // Results
    await Result.create([
      {
        studentId: student1._id,
        examId: completedExam._id,
        obtainedMarks: 85,
        grade: ResultGrade.A,
        status: ResultStatus.PASS,
      },
      {
        studentId: student2._id,
        examId: completedExam._id,
        obtainedMarks: 30,
        grade: ResultGrade.F,
        status: ResultStatus.FAIL,
      },
    ]);

    // Audit activities
    await AuditLog.create([
      {
        action: 'STUDENT_CREATED',
        resourceType: 'STUDENT',
        outcome: 'SUCCESS',
        severity: 'INFO',
        createdAt: new Date('2026-12-20T10:00:00Z'),
      },
      {
        action: 'COURSE_CREATED',
        resourceType: 'COURSE',
        outcome: 'SUCCESS',
        severity: 'INFO',
        createdAt: new Date('2026-12-21T10:00:00Z'),
      },
      {
        action: 'STUDENT_CREATED',
        resourceType: 'STUDENT',
        outcome: 'FAILURE',
        severity: 'WARNING',
        createdAt: new Date('2026-12-22T10:00:00Z'),
      },
      {
        action: 'USER_CREATED',
        resourceType: 'USER',
        outcome: 'SUCCESS',
        severity: 'INFO',
        createdAt: new Date('2026-12-23T10:00:00Z'),
      },
    ]);
  });

  // 1. Verify summary statistics
  it('should retrieve summary counts', async () => {
    const result =
      await dashboardRepository.getSummaryCounts();

    expect(result).toEqual({
      totalStudents: 3,
      totalTeachers: 1,
      totalCourses: 2,
      totalSubjects: 2,
      activeEnrollments: 3,
    });
  });

  // 2. Verify monthly enrollment aggregation
  it('should aggregate monthly enrollment counts', async () => {
    const result =
      await dashboardRepository.getMonthlyEnrollments(
        new Date('2025-12-31T18:30:00Z'),
        NOW
      );

    expect(result).toEqual([
      {
        month: '2026-01',
        enrollments: 1,
      },
      {
        month: '2026-06',
        enrollments: 2,
      },
      {
        month: '2026-07',
        enrollments: 1,
      },
    ]);
  });

  // 3. Verify empty date range
  it('should return no enrollments for an empty date range', async () => {
    const result =
      await dashboardRepository.getMonthlyEnrollments(
        new Date('2020-01-01'),
        new Date('2020-12-31')
      );

    expect(result).toEqual([]);
  });

  // 4. Verify student distribution
  it('should aggregate only active enrollments', async () => {
    const result =
      await dashboardRepository.getStudentDistribution();

    expect(result).toEqual([
      {
        name: 'Computer Science',
        value: 2,
      },
      {
        name: 'Information Technology',
        value: 1,
      },
    ]);
  });

  // 5. Verify attendance aggregation
  it('should aggregate attendance by status', async () => {
    const result =
      await dashboardRepository.getAttendanceOverview();

    expect(result).toEqual({
      present: 1,
      absent: 1,
      late: 1,
    });
  });

  // 6. Verify examination performance
  it('should aggregate subject-wise pass and fail counts', async () => {
    const result =
      await dashboardRepository.getExamPerformance();

    expect(result).toEqual([
      {
        subject: 'Mathematics',
        passed: 1,
        failed: 1,
      },
    ]);
  });

  // 7. Verify recent students sorting and limit
  it('should return recent students in descending registration order', async () => {
    const result =
      await dashboardRepository.getRecentStudents(2);

    expect(result).toHaveLength(2);

    expect(result.map((student) => student.id))
      .toEqual(['ST003', 'ST002']);
  });

  // 8. Verify student-course relationship
  it('should retrieve active courses and handle unenrolled students', async () => {
    const result =
      await dashboardRepository.getRecentStudents(5);

    expect(result).toContainEqual(
      expect.objectContaining({
        id: 'ST001',
        name: 'Rahul Sharma',
        course: 'Computer Science, Information Technology',
        status: StudentStatus.ACTIVE,
      })
    );

    expect(result).toContainEqual(
      expect.objectContaining({
        id: 'ST003',
        course: 'Not enrolled',
      })
    );
  });

  // 9. Verify upcoming examinations
  it('should return future examinations only', async () => {
    const result =
      await dashboardRepository.getUpcomingExams(
        NOW,
        5
      );

    expect(result).toHaveLength(1);

    expect(result[0]).toMatchObject({
      name: 'Programming Examination',
      subject: 'Programming',
      date: '2027-01-15',
    });
  });

  // 10. Verify recent audit activities
  it('should retrieve successful supported academic activities only', async () => {
    const result =
      await dashboardRepository.getRecentActivities(5);

    expect(result).toHaveLength(2);

    expect(result.map((activity) => activity.action))
      .toEqual([
        'COURSE_CREATED',
        'STUDENT_CREATED',
      ]);
  });

  afterAll(async () => {
    if (mongoServer) {
      try {
        await mongoose.disconnect();
      } finally {
        await mongoServer.stop();
      }
    }
  });
});
