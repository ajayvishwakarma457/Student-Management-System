export type AttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE'
  | 'EXCUSED';

export interface Attendance {
  id: string;
  studentId: string;
  subjectId: string;
  enrollmentId: string;
  date: string;
  status: AttendanceStatus;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceInput {
  studentId: string;
  status: AttendanceStatus;
  remarks: string;
}

export interface BulkAttendanceInput {
  courseId: string;
  subjectId: string;
  date: string;
  records: AttendanceInput[];
}

export interface AttendanceFilters {
  courseId: string;
  subjectId: string;
  date: string;
}

export interface AttendanceRow {
  studentId: string;
  studentName: string;
  rollNumber: string;
  attendanceId: string | null;
  status: AttendanceStatus | null;
  remarks: string;
  editable: boolean;
}

export interface AttendanceStatistics {
  total: number;
  marked: number;
  unmarked: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  percentage: number | null;
}

export interface AttendanceOption {
  id: string;
  name: string;
}

export interface AttendanceSubjectOption
  extends AttendanceOption {
  courseId: string;
}

export interface AttendanceOptions {
  courses: AttendanceOption[];
  subjects: AttendanceSubjectOption[];
}