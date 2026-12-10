import { ScopeDeniedError } from './security-audit.js';
import { Types } from 'mongoose';
import { UserRole } from '../constants/roles.js';
import type { AuthUser } from '../modules/auth/auth.types.js';
import { teacherRepository } from '../modules/teachers/teacher.repository.js';
import { studentRepository } from '../modules/students/student.repository.js';
import { TeacherStatus } from '../modules/teachers/teacher.types.js';
import { StudentStatus } from '../modules/students/student.types.js';
import { EnrollmentStatus } from '../modules/enrollments/enrollment.types.js';
import { Course } from '../modules/courses/course.model.js';
import { Subject } from '../modules/subjects/subject.model.js';
import { Enrollment } from '../modules/enrollments/enrollment.model.js';
import { Exam } from '../modules/exams/exam.model.js';
import { ApiError } from './api-error.js';

function objectId(value: string): Types.ObjectId {
  if (!/^[a-f0-9]{24}$/i.test(value)) {
    throw new ApiError(400, 'Invalid resource ID');
  }
  return new Types.ObjectId(value);
}

function notFound(): never {
  throw new ScopeDeniedError();
}

export async function getTeacherByUserId(user: AuthUser) {
  if (user.role !== UserRole.TEACHER) throw new ApiError(403, 'Access denied');
  const teacher = await teacherRepository.findByUserId(user.id);
  if (!teacher || teacher.status !== TeacherStatus.ACTIVE) {
    throw new ApiError(403, 'Active teacher profile required');
  }
  return teacher;
}

export async function getStudentByUserId(user: AuthUser) {
  if (user.role !== UserRole.STUDENT) throw new ApiError(403, 'Access denied');
  const student = await studentRepository.findByUserId(user.id);
  if (!student || student.status !== StudentStatus.ACTIVE) {
    throw new ApiError(403, 'Active student profile required');
  }
  return student;
}

export async function getTeacherCourseIds(user: AuthUser) {
  const teacher = await getTeacherByUserId(user);
  const courses = await Course.find({ teacherId: teacher._id }).select('_id').lean().exec();
  return courses.map(course => course._id);
}

export async function getTeacherSubjectIds(user: AuthUser) {
  const courseIds = await getTeacherCourseIds(user);
  const subjects = await Subject.find({ courseId: { $in: courseIds } }).select('_id').lean().exec();
  return subjects.map(subject => subject._id);
}

export async function getStudentCourseIds(user: AuthUser) {
  const student = await getStudentByUserId(user);
  const enrollments = await Enrollment.find({ studentId: student._id, status: EnrollmentStatus.ACTIVE }).select('courseId').lean().exec();
  return enrollments.map(enrollment => enrollment.courseId);
}

export async function assertTeacherOwnsCourse(user: AuthUser, courseId: string) {
  const teacher = await getTeacherByUserId(user);
  const course = await Course.findOne({ _id: objectId(courseId), teacherId: teacher._id }).lean().exec();
  if (!course) notFound();
  return course;
}

export async function assertTeacherOwnsSubject(user: AuthUser, subjectId: string) {
  const courseIds = await getTeacherCourseIds(user);
  const subject = await Subject.findOne({ _id: objectId(subjectId), courseId: { $in: courseIds } }).lean().exec();
  if (!subject) notFound();
  return subject;
}

export async function assertTeacherOwnsExam(user: AuthUser, examId: string) {
  const subjectIds = await getTeacherSubjectIds(user);
  const exam = await Exam.findOne({ _id: objectId(examId), subjectId: { $in: subjectIds } }).lean().exec();
  if (!exam) notFound();
  return exam;
}

export async function assertStudentEnrolledInCourse(user: AuthUser, courseId: string) {
  const student = await getStudentByUserId(user);
  const enrollment = await Enrollment.findOne({ studentId: student._id, courseId: objectId(courseId), status: EnrollmentStatus.ACTIVE }).lean().exec();
  if (!enrollment) notFound();
  return enrollment;
}

// Pass only a studentId obtained from a trusted database record, never request input.
export async function assertStudentOwnsRecord(user: AuthUser, recordStudentId: string | Types.ObjectId) {
  const student = await getStudentByUserId(user);
  if (student._id.toString() !== objectId(recordStudentId.toString()).toString()) throw new ScopeDeniedError(true);
  return student;
}
