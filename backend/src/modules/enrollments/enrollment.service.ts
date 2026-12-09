import { enrollmentRepository } from './enrollment.repository.js';

import { studentRepository } from '../students/student.repository.js';
import { courseRepository } from '../courses/course.repository.js';

import { StudentStatus } from '../students/student.types.js';
import { CourseStatus } from '../courses/course.types.js';
import { EnrollmentStatus } from './enrollment.types.js';

import { Enrollment } from './enrollment.model.js';
import { Subject } from '../subjects/subject.model.js';
import { Attendance } from '../attendance/attendance.model.js';
import { Exam } from '../exams/exam.model.js';
import { Result } from '../results/result.model.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateEnrollmentInput,
  UpdateEnrollmentInput,
  EnrollmentQueryInput,
} from './enrollment.validation.js';

// Validate student and course eligibility
const validateEligibility = async (
  studentId: string,
  courseId: string
): Promise<void> => {
  const [student, course] = await Promise.all([
    studentRepository.findById(studentId),
    courseRepository.findById(courseId),
  ]);

  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  if (student.status !== StudentStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot enroll an inactive student'
    );
  }

  if (course.status !== CourseStatus.ACTIVE) {
    throw new ApiError(
      400,
      'Cannot enroll student in an inactive course'
    );
  }
};

// Check dependent academic records
const validateDeletion = async (
  studentId: string,
  courseId: string
): Promise<void> => {
  // Find subjects belonging to this course
  const subjects = await Subject.find({
    courseId,
  })
    .select('_id')
    .lean()
    .exec();

  const subjectIds = subjects.map(
    (subject) => subject._id
  );

  // Check attendance and retrieve course exams
  const [attendance, exams] = await Promise.all([
    Attendance.exists({
      studentId,
      subjectId: { $in: subjectIds },
    }),

    Exam.find({
      subjectId: { $in: subjectIds },
    })
      .select('_id')
      .lean()
      .exec(),
  ]);

  if (attendance) {
    throw new ApiError(
      409,
      'Cannot delete enrollment with attendance records'
    );
  }

  const examIds = exams.map((exam) => exam._id);

  // Check examination results
  const result = await Result.exists({
    studentId,
    examId: { $in: examIds },
  });

  if (result) {
    throw new ApiError(
      409,
      'Cannot delete enrollment with examination results'
    );
  }
};

export const enrollmentService = {
  // Create enrollment
  async createEnrollment(
    data: CreateEnrollmentInput
  ) {
    await validateEligibility(
      data.studentId,
      data.courseId
    );

    const existingEnrollment =
      await enrollmentRepository.findByStudentAndCourse(
        data.studentId,
        data.courseId
      );

    if (existingEnrollment) {
      throw new ApiError(
        409,
        'Student is already enrolled in this course'
      );
    }

    return enrollmentRepository.create(data);
  },

  // Get all enrollments
  async getAllEnrollments(
    query: EnrollmentQueryInput
  ) {
    return enrollmentRepository.findAll(query);
  },

  // Get enrollment by ID
  async getEnrollmentById(id: string) {
    const enrollment =
      await enrollmentRepository.findById(id);

    if (!enrollment) {
      throw new ApiError(
        404,
        'Enrollment not found'
      );
    }

    return enrollment;
  },

  // Get enrollments belonging to a student
  async getEnrollmentsByStudent(
    studentId: string,
    query: EnrollmentQueryInput
  ) {
    const student =
      await studentRepository.findById(studentId);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    return enrollmentRepository.findByStudentId(
      studentId,
      query
    );
  },

  // Get enrollments belonging to a course
  async getEnrollmentsByCourse(
    courseId: string,
    query: EnrollmentQueryInput
  ) {
    const course =
      await courseRepository.findById(courseId);

    if (!course) {
      throw new ApiError(404, 'Course not found');
    }

    return enrollmentRepository.findByCourseId(
      courseId,
      query
    );
  },

  // Update enrollment status
  async updateEnrollment(
    id: string,
    data: UpdateEnrollmentInput
  ) {
    const enrollment =
      await enrollmentRepository.findById(id);

    if (!enrollment) {
      throw new ApiError(
        404,
        'Enrollment not found'
      );
    }

    // Repeating the same status is allowed
    if (enrollment.status === data.status) {
      return enrollment;
    }

    // Completed and cancelled are terminal states
    if (
      enrollment.status !== EnrollmentStatus.ACTIVE
    ) {
      throw new ApiError(
        409,
        'Cannot change a terminal enrollment status'
      );
    }

    // Atomic conditional update
    const updatedEnrollment =
      await enrollmentRepository.updateStatus(
        id,
        enrollment.status,
        data.status
      );

    if (!updatedEnrollment) {
      const exists =
        await enrollmentRepository.existsById(id);

      if (!exists) {
        throw new ApiError(
          404,
          'Enrollment not found'
        );
      }

      throw new ApiError(
        409,
        'Enrollment status changed concurrently'
      );
    }

    return updatedEnrollment;
  },

  // Delete enrollment
  async deleteEnrollment(id: string) {
    // Retrieve raw references without population
    const enrollment = await Enrollment.findById(id)
      .lean()
      .exec();

    if (!enrollment) {
      throw new ApiError(
        404,
        'Enrollment not found'
      );
    }

    // Preserve completed enrollment history
    if (
      enrollment.status === EnrollmentStatus.COMPLETED
    ) {
      throw new ApiError(
        409,
        'Cannot delete a completed enrollment'
      );
    }

    await validateDeletion(
      enrollment.studentId.toString(),
      enrollment.courseId.toString()
    );

    // Prevent deletion if status changed concurrently
    const deletedEnrollment =
      await Enrollment.findOneAndDelete({
        _id: id,
        status: enrollment.status,
      })
        .lean()
        .exec();

    if (!deletedEnrollment) {
      const exists =
        await enrollmentRepository.existsById(id);

      if (!exists) {
        throw new ApiError(
          404,
          'Enrollment not found'
        );
      }

      throw new ApiError(
        409,
        'Enrollment status changed concurrently'
      );
    }

    return deletedEnrollment;
  },
};