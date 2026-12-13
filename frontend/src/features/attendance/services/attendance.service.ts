import { env } from '../../../config/env';
import { useAuthStore } from '../../../stores';
import { ROLES } from '../../../constants/roles';
import { ApiError } from '../../../utils/api-error';

import { studentRepository } from
  '../../../mocks/student.repository';

import { academicRepository } from
  '../../../mocks/academic.repository';

import { enrollmentRepository } from
  '../../../mocks/enrollment.repository';

import { attendanceRepository as db } from
  '../../../mocks/attendance.repository';

import {
  attendanceFiltersSchema,
  bulkAttendanceSchema,
} from '../schemas/attendance.schema';

import type {
  Attendance,
  AttendanceFilters,
  AttendanceRow,
  AttendanceOptions,
  AttendanceStatistics,
  BulkAttendanceInput,
} from '../types/attendance.types';

function ensureAdmin() {
  const { user, status } = useAuthStore.getState();

  if (
    !env.IS_DEVELOPMENT ||
    !env.ENABLE_MOCK_AUTH ||
    status !== 'authenticated' ||
    user?.role !== ROLES.ADMIN
  ) {
    throw new ApiError(
      'Access denied.',
      'FORBIDDEN',
      403
    );
  }
}

function validateSubject(
  courseId: string,
  subjectId: string
) {
  const course = academicRepository.courses.find(
    (item) => item.id === courseId
  );

  const subject = academicRepository.subjects.find(
    (item) => item.id === subjectId
  );

  if (!course || !subject) {
    throw new ApiError(
      'Course or subject not found.',
      'NOT_FOUND',
      404
    );
  }

  if (subject.courseId !== courseId) {
    throw new ApiError(
      'Subject does not belong to the selected course.',
      'CONFLICT',
      409
    );
  }

  return { course, subject };
}

function findEligibleEnrollment(
  studentId: string,
  courseId: string,
  date: string
) {
  return enrollmentRepository.enrollments.find(
    (item) =>
      item.studentId === studentId &&
      item.courseId === courseId &&
      item.status === 'ACTIVE' &&
      item.enrollmentDate <= date
  );
}

export function calculateAttendanceStatistics(
  rows: AttendanceRow[]
): AttendanceStatistics {
  const present = rows.filter(
    (row) => row.status === 'PRESENT'
  ).length;

  const absent = rows.filter(
    (row) => row.status === 'ABSENT'
  ).length;

  const late = rows.filter(
    (row) => row.status === 'LATE'
  ).length;

  const excused = rows.filter(
    (row) => row.status === 'EXCUSED'
  ).length;

  const marked = present + absent + late + excused;

  const denominator = present + absent + late;

  return {
    total: rows.length,
    marked,
    unmarked: rows.length - marked,
    present,
    absent,
    late,
    excused,

    percentage: denominator > 0
      ? Number(
          (((present + late) / denominator) * 100)
            .toFixed(2)
        )
      : null,
  };
}

export const attendanceService = {
  async getOptions(): Promise<AttendanceOptions> {
    ensureAdmin();

    return {
      courses: academicRepository.courses.map(
        (course) => ({
          id: course.id,
          name: course.name,
        })
      ),

      subjects: academicRepository.subjects.map(
        (subject) => ({
          id: subject.id,
          name: subject.name,
          courseId: subject.courseId,
        })
      ),
    };
  },

  async getAttendance(
    filters: AttendanceFilters
  ): Promise<AttendanceRow[]> {
    ensureAdmin();

    const data = attendanceFiltersSchema.parse(filters);

    const { course, subject } = validateSubject(
      data.courseId,
      data.subjectId
    );

    const existingRecords = db.records.filter(
      (record) =>
        record.subjectId === data.subjectId &&
        record.date === data.date
    );

    const eligibleEnrollments =
      enrollmentRepository.enrollments.filter(
        (enrollment) =>
          enrollment.courseId === data.courseId &&
          enrollment.status === 'ACTIVE' &&
          enrollment.enrollmentDate <= data.date
      );

    const studentIds = new Set([
      ...eligibleEnrollments.map(
        (item) => item.studentId
      ),

      ...existingRecords.map(
        (item) => item.studentId
      ),
    ]);

    const rows: AttendanceRow[] = [];

    for (const studentId of studentIds) {
      const student = studentRepository.students.find(
        (item) => item.id === studentId
      );

      const existing = existingRecords.find(
        (item) => item.studentId === studentId
      );

      const enrollment = findEligibleEnrollment(
        studentId,
        data.courseId,
        data.date
      );

      const eligible =
        Boolean(enrollment) &&
        student?.status === 'ACTIVE' &&
        course.status === 'ACTIVE' &&
        subject.status === 'ACTIVE';

      if (!eligible && !existing) {
        continue;
      }

      rows.push({
        studentId,

        studentName: student
          ? `${student.firstName} ${student.lastName}`
          : 'Unavailable student',

        rollNumber: student?.rollNumber ?? '-',

        attendanceId: existing?.id ?? null,

        status: existing?.status ?? null,

        remarks: existing?.remarks ?? '',

        editable: eligible || Boolean(existing),
      });
    }

    return rows.sort((a, b) =>
      a.studentName.localeCompare(b.studentName)
    );
  },

  async saveBulkAttendance(
    input: BulkAttendanceInput
  ): Promise<Attendance[]> {
    ensureAdmin();

    const data = bulkAttendanceSchema.parse(input);

    const { course, subject } = validateSubject(
      data.courseId,
      data.subjectId
    );

    const now = new Date().toISOString();

    // Stage all changes before modifying the repository.
    const staged = structuredClone(db.records);

    const savedRecords: Attendance[] = [];

    for (const record of data.records) {
      const student = studentRepository.students.find(
        (item) => item.id === record.studentId
      );

      if (!student) {
        throw new ApiError(
          'Student not found.',
          'NOT_FOUND',
          404
        );
      }

      const existing = staged.find(
        (item) =>
          item.studentId === record.studentId &&
          item.subjectId === data.subjectId &&
          item.date === data.date
      );

      // Existing records can be corrected.
      if (existing) {
        existing.status = record.status;
        existing.remarks = record.remarks;
        existing.updatedAt = now;

        savedRecords.push(existing);

        continue;
      }

      const enrollment = findEligibleEnrollment(
        record.studentId,
        data.courseId,
        data.date
      );

      if (
        !enrollment ||
        student.status !== 'ACTIVE' ||
        course.status !== 'ACTIVE' ||
        subject.status !== 'ACTIVE'
      ) {
        throw new ApiError(
          `Student ${student.rollNumber} is not eligible for attendance.`,
          'CONFLICT',
          409
        );
      }

      const attendance: Attendance = {
        id: crypto.randomUUID(),

        studentId: record.studentId,

        subjectId: data.subjectId,

        enrollmentId: enrollment.id,

        date: data.date,

        status: record.status,

        remarks: record.remarks,

        createdAt: now,

        updatedAt: now,
      };

      staged.push(attendance);

      savedRecords.push(attendance);
    }

    // Commit only after every record passes validation.
    db.records = staged;

    return structuredClone(savedRecords);
  },

  async getStudentReport(
    studentId: string,
    subjectId?: string
  ): Promise<AttendanceStatistics> {
    ensureAdmin();

    const student = studentRepository.students.find(
      (item) => item.id === studentId
    );

    if (!student) {
      throw new ApiError(
        'Student not found.',
        'NOT_FOUND',
        404
      );
    }

    const rows: AttendanceRow[] = db.records
      .filter(
        (item) =>
          item.studentId === studentId &&
          (!subjectId || item.subjectId === subjectId)
      )
      .map((item) => ({
        studentId: item.studentId,

        studentName:
          `${student.firstName} ${student.lastName}`,

        rollNumber: student.rollNumber,

        attendanceId: item.id,

        status: item.status,

        remarks: item.remarks,

        editable: false,
      }));

    return calculateAttendanceStatistics(rows);
  },
};