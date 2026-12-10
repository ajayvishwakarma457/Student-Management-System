import { Result } from '../results/result.model.js';
import type { IResult } from '../results/result.types.js';
import type { ResultQueryInput, UpdateResultInput } from '../results/result.validation.js';
import { Exam } from '../exams/exam.model.js';
import type { IExam } from '../exams/exam.types.js';
import type { ExamQueryInput, UpdateExamInput } from '../exams/exam.validation.js';
import { Attendance } from '../attendance/attendance.model.js';
import type { AttendanceQueryInput, UpdateAttendanceInput } from '../attendance/attendance.validation.js';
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
  updateAttendance(id: string, subjectIds: Types.ObjectId[], data: UpdateAttendanceInput) {
    return Attendance.findOneAndUpdate({ _id: id, subjectId: { $in: subjectIds } }, { $set: data }, { new: true, runValidators: true }).lean().exec();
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
  findExam(id: string, subjectIds: Types.ObjectId[]) {
    return Exam.findOne({ _id: id, subjectId: { $in: subjectIds } }).lean().exec();
  },
  async updateExam(existing: IExam, subjectIds: Types.ObjectId[], data: UpdateExamInput) {
    // Validate the complete merged document; the model's marks validator uses document context.
    const candidate = Exam.hydrate(existing);
    candidate.set(data);
    await candidate.validate();
    // Compare the original values to prevent stale updates to the same exam.
    return Exam.findOneAndUpdate({
      _id: existing._id, subjectId: { $in: subjectIds },
      updatedAt: existing.updatedAt, name: existing.name, examDate: existing.examDate,
      totalMarks: existing.totalMarks, passingMarks: existing.passingMarks,
    }, { $set: data }, { new: true }).lean().exec();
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
  findResult(id: string, examIds: Types.ObjectId[]) {
    return Result.findOne({ _id: id, examId: { $in: examIds } }).lean().exec();
  },
  updateResult(existing: IResult, examIds: Types.ObjectId[], data: UpdateResultInput & Partial<Pick<IResult, 'grade' | 'status'>>) {
    return Result.findOneAndUpdate({ _id: existing._id, examId: { $in: examIds }, updatedAt: existing.updatedAt, obtainedMarks: existing.obtainedMarks, grade: existing.grade, status: existing.status, remarks: existing.remarks ?? { $exists: false } }, { $set: data }, { new: true, runValidators: true }).lean().exec();
  },
};
