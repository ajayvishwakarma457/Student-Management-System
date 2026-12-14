import { academicRepository } from '../../src/mocks/academic.repository';
import { attendanceRepository } from '../../src/mocks/attendance.repository';
import { enrollmentRepository } from '../../src/mocks/enrollment.repository';
import { examRepository } from '../../src/mocks/exam.repository';
import { resultRepository } from '../../src/mocks/result.repository';
import { studentRepository } from '../../src/mocks/student.repository';
import { teacherRepository } from '../../src/mocks/teacher.repository';

function snapshot<T>(rows: T[]) {
  const seed = structuredClone(rows);
  return () => { rows.splice(0, rows.length, ...structuredClone(seed)); };
}
const restore = [
  snapshot(academicRepository.courses), snapshot(academicRepository.subjects),
  snapshot(attendanceRepository.records), snapshot(enrollmentRepository.enrollments),
  snapshot(examRepository.exams), snapshot(resultRepository.results),
  snapshot(studentRepository.students), snapshot(studentRepository.profiles),
  snapshot(teacherRepository.teachers),
];
export function resetTestData() { restore.forEach((reset) => reset()); }
