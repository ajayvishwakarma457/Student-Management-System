import type { Types } from 'mongoose';
import { courseRepository } from '../courses/course.repository.js';
import { Subject } from '../subjects/subject.model.js';
import type { TeacherCourseQuery, TeacherSubjectQuery } from './teacher-portal.types.js';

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
};
