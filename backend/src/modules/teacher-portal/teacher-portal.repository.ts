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
};
