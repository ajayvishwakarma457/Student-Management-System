import { Course } from '../courses/course.model.js';

import {
  AttendanceStatus,
} from '../attendance/attendance.types.js';

import {
  ResultStatus,
} from '../results/result.types.js';


import { Result } from '../results/result.model.js';
import type { ResultQueryInput } from '../results/result.validation.js';
import { Exam } from '../exams/exam.model.js';
import type { ExamQueryInput } from '../exams/exam.validation.js';
import { Attendance } from '../attendance/attendance.model.js';
import type { AttendanceQueryInput } from '../attendance/attendance.validation.js';
import type { Types } from 'mongoose';
import { courseRepository } from '../courses/course.repository.js';
import { Subject } from '../subjects/subject.model.js';
import type { TeacherCourseQuery, TeacherSubjectQuery, TeacherStudentQuery, TeacherEnrollmentQuery } from './teacher-portal.types.js';

import { Student } from '../students/student.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { EnrollmentStatus } from '../enrollments/enrollment.types.js';

function pagination(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total, hasPreviousPage: page > 1 };
}

export const teacherPortalRepository = {
  findCourses(teacherId: string, query: TeacherCourseQuery) {
    return courseRepository.findByTeacherId(teacherId, query);
  },
  async findSubjects(courseIds: Types.ObjectId[], query: TeacherSubjectQuery) {
    const { page, limit, search, sortBy, sortOrder } = query;
    const escaped = search?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = {
      courseId: { $in: courseIds },
      ...(escaped ? { $or: [{ name: new RegExp(escaped, 'i') }, { subjectCode: new RegExp(escaped, 'i') }] } : {}),
    };
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [subjects, total] = await Promise.all([
      Subject.find(filter).sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit).limit(limit).lean().exec(),
      Subject.countDocuments(filter).exec(),
    ]);
    return { subjects, pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total, hasPreviousPage: page > 1 } };
  },
  async findStudents(courseIds: Types.ObjectId[], query: TeacherStudentQuery) {
    const { page, limit, search, status, sortBy, sortOrder } = query;
    const studentIds = await Enrollment.distinct('studentId', {
      courseId: { $in: courseIds }, status: EnrollmentStatus.ACTIVE,
    }).exec();
    const escaped = search?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = escaped ? new RegExp(escaped, 'i') : undefined;
    const filter = {
      _id: { $in: studentIds },
      ...(status ? { status } : {}),
      ...(regex ? { $or: [{ firstName: regex }, { lastName: regex }, { email: regex }, { studentCode: regex }] } : {}),
    };
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [students, total] = await Promise.all([
      Student.find(filter).select('_id studentCode firstName lastName email status admissionDate createdAt updatedAt')
        .sort({ [sortBy]: direction, _id: direction }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Student.countDocuments(filter).exec(),
    ]);
    return { students, pagination: pagination(page, limit, total) };
  },
  async findEnrollments(courseIds: Types.ObjectId[], query: TeacherEnrollmentQuery) {
    const { page, limit, studentId, status, sortBy, sortOrder } = query;
    const filter = {
      courseId: { $in: courseIds },
      ...(studentId ? { studentId } : {}),
      ...(status ? { status } : {}),
    };
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [enrollments, total] = await Promise.all([
      Enrollment.find(filter).sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit).limit(limit).lean().exec(),
      Enrollment.countDocuments(filter).exec(),
    ]);
    return { enrollments, pagination: pagination(page, limit, total) };
  },
  async findAttendance(subjectIds: Types.ObjectId[], query: AttendanceQueryInput) {
    const { page, limit, studentId, status, fromDate, toDate, sortBy, sortOrder } = query;
    const filter = {
      subjectId: { $in: subjectIds },
      ...(studentId ? { studentId } : {}),
      ...(status ? { status } : {}),
      ...(fromDate || toDate ? { date: { ...(fromDate ? { $gte: fromDate } : {}), ...(toDate ? { $lte: toDate } : {}) } } : {}),
    };
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [attendance, total] = await Promise.all([
      Attendance.find(filter).sort({ [sortBy]: direction, _id: direction }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Attendance.countDocuments(filter).exec(),
    ]);
    return { attendance, pagination: pagination(page, limit, total) };
  },
  async findExams(subjectIds: Types.ObjectId[], query: ExamQueryInput) {
    const { page, limit, search, fromDate, toDate, sortBy, sortOrder } = query;
    const escaped = search?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = {
      subjectId: { $in: subjectIds },
      ...(escaped ? { name: new RegExp(escaped, 'i') } : {}),
      ...(fromDate || toDate ? { examDate: { ...(fromDate ? { $gte: fromDate } : {}), ...(toDate ? { $lte: toDate } : {}) } } : {}),
    };
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [exams, total] = await Promise.all([
      Exam.find(filter).sort({ [sortBy]: direction, _id: direction }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Exam.countDocuments(filter).exec(),
    ]);
    return { exams, pagination: pagination(page, limit, total) };
  },
  async findExamIds(subjectIds: Types.ObjectId[]) {
    const exams = await Exam.find({ subjectId: { $in: subjectIds } }).select('_id').lean().exec();
    return exams.map(exam => exam._id);
  },
  async findResults(examIds: Types.ObjectId[], query: ResultQueryInput) {
    const { page, limit, studentId, grade, status, sortBy, sortOrder } = query;
    const filter = { examId: { $in: examIds }, ...(studentId ? { studentId } : {}), ...(grade ? { grade } : {}), ...(status ? { status } : {}) };
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [results, total] = await Promise.all([
      Result.find(filter).sort({ [sortBy]: direction, _id: direction }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Result.countDocuments(filter).exec(),
    ]);
    return { results, pagination: pagination(page, limit, total) };
  },
  async getDashboardData(
  teacherId: Types.ObjectId,
  now: Date
) {
  // 1. Retrieve courses assigned to the teacher
  const courses = await Course.find({
    teacherId,
  })
    .select('_id courseCode name description status')
    .sort({ name: 1, _id: 1 })
    .lean()
    .exec();

  const courseIds = courses.map(
    (course) => course._id
  );

  // 2. Retrieve subjects and enrolled student IDs
  const [subjects, studentIds] = await Promise.all([
    Subject.find({
      courseId: { $in: courseIds },
    })
      .select('_id courseId name')
      .lean()
      .exec(),

    Enrollment.distinct('studentId', {
      courseId: { $in: courseIds },
      status: EnrollmentStatus.ACTIVE,
    }).exec(),
  ]);

  const subjectIds = subjects.map(
    (subject) => subject._id
  );

  // 3. Define ownership filters
  const attendanceFilter = {
    subjectId: { $in: subjectIds },
  };

  const examFilter = {
    subjectId: { $in: subjectIds },
  };

  const upcomingExamFilter = {
    ...examFilter,
    examDate: { $gte: now },
  };

  // 4. Retrieve statistics in parallel
  const [
    totalStudents,
    totalAttendance,
    attendedRecords,
    exams,
    upcomingExams,
  ] = await Promise.all([
    Student.countDocuments({
      _id: { $in: studentIds },
    }).exec(),

    Attendance.countDocuments(
      attendanceFilter
    ).exec(),

    Attendance.countDocuments({
      ...attendanceFilter,
      status: {
        $in: [
          AttendanceStatus.PRESENT,
          AttendanceStatus.LATE,
        ],
      },
    }).exec(),

    Exam.find(examFilter)
      .select('_id')
      .lean()
      .exec(),

    Exam.find(upcomingExamFilter)
      .select(
        '_id subjectId name examDate totalMarks passingMarks'
      )
      .sort({ examDate: 1, _id: 1 })
      .lean()
      .exec(),
  ]);

  const examIds = exams.map(
    (exam) => exam._id
  );

  // 5. Retrieve examination result statistics
  const resultFilter = {
    examId: { $in: examIds },
  };

  const [totalResults, passedResults] =
    await Promise.all([
      Result.countDocuments(
        resultFilter
      ).exec(),

      Result.countDocuments({
        ...resultFilter,
        status: ResultStatus.PASS,
      }).exec(),
    ]);

  // 6. Return raw dashboard data
  return {
    courses,
    subjects,
    upcomingExams,

    totalCourses: courses.length,
    totalSubjects: subjects.length,
    totalStudents,
    totalExams: exams.length,
    scheduledExams: upcomingExams.length,
    totalResults,

    totalAttendance,
    attendedRecords,
    passedResults,
  };
},
};
