import { resultRepository } from '../results/result.repository.js';
import type { StudentResultQuery, StudentReportCardQuery } from './student-portal.types.js';
import { Exam } from '../exams/exam.model.js';
import type { IExam } from '../exams/exam.types.js';
import { ApiError } from '../../utils/api-error.js';
import type { StudentExamQuery } from './student-portal.types.js';
import { attendanceRepository } from '../attendance/attendance.repository.js';
import type { StudentAttendanceQuery, StudentAttendanceSummaryQuery } from './student-portal.types.js';
import type { FilterQuery } from 'mongoose';
import { Course } from '../courses/course.model.js';
import { Subject } from '../subjects/subject.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { EnrollmentStatus, type IEnrollment } from '../enrollments/enrollment.types.js';
import type { ICourse } from '../courses/course.types.js';
import type { ISubject } from '../subjects/subject.types.js';
import type { StudentCourseQuery, StudentSubjectQuery, StudentEnrollmentQuery } from './student-portal.types.js';

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function pagination(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total, hasPreviousPage: page > 1 };
}

import type { Types } from 'mongoose';
import { StudentProfile } from '../student-profiles/student-profile.model.js';
import type { StudentPortalDetailedProfile } from './student-portal.types.js';

export const studentPortalRepository = {
  async findDetailedProfile(studentId: Types.ObjectId): Promise<StudentPortalDetailedProfile | null> {
    return StudentProfile.findOne({ studentId })
      .select('_id studentId dateOfBirth gender address.street address.city address.state address.country address.postalCode guardianName guardianPhone profileImage createdAt updatedAt')
      .lean().exec();
  },
  async findEligibleCourseIds(studentId: Types.ObjectId) {
    const rows = await Enrollment.find({ studentId, status: { $in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] } }).select('courseId').lean().exec();
    return rows.map(row => row.courseId);
  },
  async findCourses(courseIds: Types.ObjectId[], query: StudentCourseQuery) {
    const filter: FilterQuery<ICourse> = { _id: { $in: courseIds } };
    if (query.status) filter.status = query.status;
    if (query.search) { const regex = new RegExp(escapeRegex(query.search), 'i'); filter.$or = [{name: regex}, {courseCode: regex}, {description: regex}]; }
    const { page, limit, sortBy, sortOrder } = query;
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [courses, total] = await Promise.all([
      Course.find(filter).select('_id courseCode name description teacherId durationInMonths status createdAt updatedAt').sort({ [sortBy]: direction, _id: direction }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Course.countDocuments(filter).exec(),
    ]);
    return { courses, pagination: pagination(page, limit, total) };
  },
  async findSubjects(courseIds: Types.ObjectId[], query: StudentSubjectQuery) {
    const filter: FilterQuery<ISubject> = { courseId: { $in: courseIds } };
    if (query.search) { const regex = new RegExp(escapeRegex(query.search), 'i'); filter.$or = [{name: regex}, {subjectCode: regex}]; }
    const { page, limit, sortBy, sortOrder } = query;
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [subjects, total] = await Promise.all([
      Subject.find(filter).select('_id courseId subjectCode name description credits createdAt updatedAt').sort({ [sortBy]: direction, _id: direction }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Subject.countDocuments(filter).exec(),
    ]);
    return { subjects, pagination: pagination(page, limit, total) };
  },
  async findEnrollments(studentId: Types.ObjectId, query: StudentEnrollmentQuery) {
    const filter: FilterQuery<IEnrollment> = { studentId };
    if (query.courseId) filter.courseId = query.courseId;
    if (query.status) filter.status = query.status;
    const { page, limit, sortBy, sortOrder } = query;
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [enrollments, total] = await Promise.all([
      Enrollment.find(filter).select('_id studentId courseId enrollmentDate status createdAt updatedAt').sort({ [sortBy]: direction, _id: direction }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Enrollment.countDocuments(filter).exec(),
    ]);
    return { enrollments, pagination: pagination(page, limit, total) };
  },

  async findAttendance(studentId: Types.ObjectId, query: StudentAttendanceQuery) {
    return attendanceRepository.findByStudentId(studentId.toString(), query);
  },
  async findAttendanceSummary(studentId: Types.ObjectId, query: StudentAttendanceSummaryQuery) {
    return attendanceRepository.getStudentSummary(studentId.toString(), query);
  },
  async findExams(studentId: Types.ObjectId, query: StudentExamQuery) {
    const enrollments = await Enrollment.find({ studentId, status: EnrollmentStatus.ACTIVE })
      .select('courseId enrollmentDate').lean().exec();
    const subjects = await Subject.find({ courseId: { $in: enrollments.map(e => e.courseId) } })
      .select('_id courseId').lean().exec();
    const eligible = query.subjectId
      ? subjects.filter(s => s._id.toString() === query.subjectId?.toLowerCase())
      : subjects;
    if (query.subjectId && !eligible.length) throw new ApiError(404, 'Resource not found');
    const { page, limit, sortBy, sortOrder } = query;
    if (!eligible.length) return { exams: [], pagination: pagination(page, limit, 0) };
    const dates = new Map(enrollments.map(e => [e.courseId.toString(), e.enrollmentDate]));
    const scopes: FilterQuery<IExam>[] = [];
    for (const subject of eligible) {
      const enrolledAt = dates.get(subject.courseId.toString());
      if (!enrolledAt) continue;
      // Compare institutional calendar days (Asia/Kolkata, UTC+05:30).
      const offset = 330 * 60 * 1000;
      const dayStart = new Date(Math.floor((enrolledAt.getTime() + offset) / 86400000) * 86400000 - offset);
      const lower = query.fromDate && query.fromDate > dayStart ? query.fromDate : dayStart;
      scopes.push({ subjectId: subject._id, examDate: { $gte: lower, ...(query.toDate ? { $lte: query.toDate } : {}) } });
    }
    if (!scopes.length) return { exams: [], pagination: pagination(page, limit, 0) };
    const filter: FilterQuery<IExam> = { $or: scopes };
    if (query.search) filter.name = new RegExp(escapeRegex(query.search), 'i');
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const [exams, total] = await Promise.all([
      Exam.find(filter).select('_id subjectId name examDate totalMarks passingMarks createdAt updatedAt')
        .sort({ [sortBy]: direction, _id: direction }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Exam.countDocuments(filter).exec(),
    ]);
    return { exams, pagination: pagination(page, limit, total) };
  },
  async findResults(studentId: Types.ObjectId, query: StudentResultQuery) {
    return resultRepository.findByStudentId(studentId.toString(), query);
  },
  async findReportCard(studentId: Types.ObjectId, query: StudentReportCardQuery) {
    const report = await resultRepository.getStudentReportCard(studentId.toString(), query);
    const totalSubjects = new Set(report.results.map(row => String(row.subject._id))).size;
    return {
      ...report,
      summary: { ...report.summary, totalSubjects, totalExams: report.results.length },
    };
  },
  async findDashboardExamSubjects(
  subjectIds: Types.ObjectId[]
) {
  if (subjectIds.length === 0) {
    return [];
  }

  return Subject.find({
    _id: {
      $in: subjectIds,
    },
  })
    .select('_id name')
    .lean()
    .exec();
},
};
