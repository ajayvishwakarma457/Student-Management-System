import { ApiError } from '../../utils/api-error.js';

import { attendanceRepository } from './attendance.repository.js';

import { studentRepository } from '../students/student.repository.js';

import { subjectRepository } from '../subjects/subject.repository.js';

import { courseRepository } from '../courses/course.repository.js';

import { enrollmentRepository } from '../enrollments/enrollment.repository.js';

import { Subject } from '../subjects/subject.model.js';

import { StudentStatus } from '../students/student.types.js';

import { CourseStatus } from '../courses/course.types.js';

import { EnrollmentStatus } from '../enrollments/enrollment.types.js';

import type {
  CreateAttendanceInput,
  UpdateAttendanceInput,
  AttendanceQueryInput,
  AttendanceSummaryQueryInput,
} from './attendance.validation.js';

// Convert a timestamp into the institution's calendar date
const getInstitutionDate = (date: Date): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
};

export const attendanceService = {
  // Mark attendance
  async createAttendance(data: CreateAttendanceInput) {
    const {
      studentId,
      subjectId,
      date,
    } = data;

    // 1. Validate student and subject
    const [student, subject] = await Promise.all([
      studentRepository.findById(studentId),

      // Retrieve unpopulated courseId
      Subject.findById(subjectId).lean().exec(),
    ]);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    if (student.status !== StudentStatus.ACTIVE) {
      throw new ApiError(400, 'Student is inactive');
    }

    if (!subject) {
      throw new ApiError(404, 'Subject not found');
    }

    const courseId = subject.courseId.toString();

    // 2. Validate course and enrollment
    const [course, enrollment] = await Promise.all([
      courseRepository.findById(courseId),

      enrollmentRepository.findByStudentAndCourse(
        studentId,
        courseId
      ),
    ]);

    if (!course) {
      throw new ApiError(404, 'Course not found');
    }

    if (course.status !== CourseStatus.ACTIVE) {
      throw new ApiError(400, 'Course is inactive');
    }

    if (!enrollment) {
      throw new ApiError(
        400,
        'Student is not enrolled in this course'
      );
    }

    if (enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new ApiError(
        400,
        'Student enrollment is not active'
      );
    }

    // 3. Validate attendance date
    const attendanceDate = date
      .toISOString()
      .slice(0, 10);

    const enrollmentDate = getInstitutionDate(
      enrollment.enrollmentDate
    );

    if (attendanceDate < enrollmentDate) {
      throw new ApiError(
        400,
        'Attendance date cannot precede enrollment date'
      );
    }

    if (attendanceDate > getInstitutionDate(new Date())) {
      throw new ApiError(
        400,
        'Attendance date cannot be in the future'
      );
    }

    // 4. Check duplicate attendance
    const existingAttendance =
      await attendanceRepository.findByStudentSubjectAndDate(
        studentId,
        subjectId,
        date
      );

    if (existingAttendance) {
      throw new ApiError(
        409,
        'Attendance already exists for this student, subject and date'
      );
    }

    // 5. Create attendance
    return attendanceRepository.create(data);
  },

  // Get all attendance records
  async getAllAttendance(query: AttendanceQueryInput) {
    return attendanceRepository.findAll(query);
  },

  // Get attendance by ID
  async getAttendanceById(id: string) {
    const attendance =
      await attendanceRepository.findById(id);

    if (!attendance) {
      throw new ApiError(404, 'Attendance not found');
    }

    return attendance;
  },

  // Get student attendance
  async getAttendanceByStudent(
    studentId: string,
    query: AttendanceQueryInput
  ) {
    const student =
      await studentRepository.findById(studentId);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    return attendanceRepository.findByStudentId(
      studentId,
      query
    );
  },

  // Get subject attendance
  async getAttendanceBySubject(
    subjectId: string,
    query: AttendanceQueryInput
  ) {
    const subject =
      await subjectRepository.findById(subjectId);

    if (!subject) {
      throw new ApiError(404, 'Subject not found');
    }

    return attendanceRepository.findBySubjectId(
      subjectId,
      query
    );
  },

  // Update attendance
  async updateAttendance(
    id: string,
    data: UpdateAttendanceInput
  ) {
    const attendance =
      await attendanceRepository.updateById(id, data);

    if (!attendance) {
      throw new ApiError(404, 'Attendance not found');
    }

    return attendance;
  },

  // Delete attendance
  async deleteAttendance(id: string): Promise<void> {
    const attendance =
      await attendanceRepository.deleteById(id);

    if (!attendance) {
      throw new ApiError(404, 'Attendance not found');
    }
  },

  // Get student attendance summary
  async getStudentSummary(
    studentId: string,
    query: AttendanceSummaryQueryInput
  ) {
    const student =
      await studentRepository.findById(studentId);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    if (query.subjectId) {
      const subject =
        await subjectRepository.findById(query.subjectId);

      if (!subject) {
        throw new ApiError(404, 'Subject not found');
      }
    }

    return attendanceRepository.getStudentSummary(
      studentId,
      query
    );
  },
};