import type { StudentAttendanceRecord, StudentAttendanceData, StudentAttendanceResponse } from '../../src/features/student-portal/types/student-portal.types';

export const sampleAttendance: StudentAttendanceRecord = {
  _id: 'attendance-1',
  studentId: { _id: 'student-1', studentCode: 'ST001', firstName: 'Test', lastName: 'Student', status: 'ACTIVE' },
  subjectId: {
    _id: 'subject-1', subjectCode: 'SUB001', name: 'Node.js Fundamentals', credits: 4,
    courseId: { _id: 'course-1', courseCode: 'CRS001', name: 'Backend Development', teacherId: null, status: 'ACTIVE' },
  },
  date: '2026-12-09T00:00:00.000Z',
  status: 'PRESENT', remarks: 'Attended full lecture',
  createdAt: '2026-12-09T10:00:00.000Z', updatedAt: '2026-12-09T10:00:00.000Z',
};

export function attendanceData(attendance: StudentAttendanceRecord[] = [sampleAttendance], page = 1, limit = 10, total = attendance.length): StudentAttendanceData {
  const totalPages = Math.ceil(total / limit);
  return { attendance, pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 } };
}

export function attendanceResponse(data = attendanceData()): StudentAttendanceResponse {
  return { success: true, message: 'Resource retrieved successfully', data };
}
