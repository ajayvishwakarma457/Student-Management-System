import '../utils/integration-setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import { useAuthStore } from '../../src/stores/auth.store';
import { teacherPortalService as service } from '../../src/features/teacher-portal/services/teacher-portal.service';
import TeacherDashboardPage from '../../src/features/teacher-portal/pages/TeacherDashboardPage';
import TeacherCoursesPage from '../../src/features/teacher-portal/pages/TeacherCoursesPage';
import TeacherStudentsPage from '../../src/features/teacher-portal/pages/TeacherStudentsPage';
import TeacherAttendancePage from '../../src/features/teacher-portal/pages/TeacherAttendancePage';
import TeacherExamsPage from '../../src/features/teacher-portal/pages/TeacherExamsPage';
import TeacherResultsPage from '../../src/features/teacher-portal/pages/TeacherResultsPage';
import { academicRepository } from '../../src/mocks/academic.repository';
import { teacherRepository } from '../../src/mocks/teacher.repository';
import { enrollmentRepository } from '../../src/mocks/enrollment.repository';
import { attendanceRepository } from '../../src/mocks/attendance.repository';
import { examRepository } from '../../src/mocks/exam.repository';
import { resultRepository } from '../../src/mocks/result.repository';

beforeEach(async () => { await loginAs('TEACHER'); });

describe('Teacher portal pages', () => {
  it.each([
    [TeacherDashboardPage, 'Welcome, Rajesh Sharma'],
    [TeacherCoursesPage, 'My Courses'],
    [TeacherStudentsPage, 'My Students'],
    [TeacherAttendancePage, 'Student Attendance'],
    [TeacherExamsPage, 'My Examinations'],
    [TeacherResultsPage, 'Student Results'],
  ] as const)('renders page %s', async (Page, title) => {
    renderWithProviders(<Page />);
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  });
  it('shows only assigned courses', async () => {
    renderWithProviders(<TeacherCoursesPage />);
    expect(await screen.findByText('Computer Science')).toBeInTheDocument();
    expect(screen.getByText('Web Development')).toBeInTheDocument();
    expect(screen.queryByText('Mathematics')).not.toBeInTheDocument();
  });
});

describe('Teacher portal service', () => {
  it('returns teacher identity and distinct student counts', async () => {
    expect(await service.getDashboard()).toMatchObject({ teacherId: 'TCH001', teacherName: 'Rajesh Sharma', statistics: { totalCourses: 2, totalSubjects: 4, totalStudents: 2 } });
  });
  it('returns assigned courses only', async () => {
    expect((await service.getResources('courses')).map(r => r.id)).toEqual(['CR001', 'CR002']);
  });
  it('returns active enrollment rows', async () => {
    expect((await service.getResources('students')).map(r => r.id)).toEqual(['EN001', 'EN002', 'EN003']);
  });
  it('excludes unrelated enrollments', async () => {
    enrollmentRepository.enrollments.push({ ...enrollmentRepository.enrollments[0]!, id: 'foreign', courseId: 'CR003', studentId: 'ST003' });
    expect((await service.getResources('students')).some(r => r.id === 'foreign')).toBe(false);
  });
  it('excludes cancelled enrollments from student list', async () => {
    enrollmentRepository.enrollments[0]!.status = 'CANCELLED';
    expect((await service.getResources('students')).map(r => r.id)).not.toContain('EN001');
  });
  it('returns empty resources when no courses are assigned', async () => {
    academicRepository.courses.forEach(c => { c.teacherId = 'TCH002'; });
    expect(await service.getResources('courses')).toEqual([]);
    expect(await service.getResources('students')).toEqual([]);
    expect((await service.getDashboard()).statistics.totalStudents).toBe(0);
  });
  it('returns null percentages for empty records', async () => {
    expect((await service.getDashboard()).statistics).toMatchObject({ attendancePercentage: null, passPercentage: null });
  });
  it('filters attendance by enrollment and subject ownership', async () => {
    const row = { id: 'att-1', enrollmentId: 'EN001', studentId: 'ST001', subjectId: 'SB001', date: '2026-12-02', status: 'PRESENT' } as (typeof attendanceRepository.records)[number];
    attendanceRepository.records.push(row, { ...row, id: 'att-2', studentId: 'ST003' }, { ...row, id: 'att-3', subjectId: 'SB003' });
    expect((await service.getResources('attendance')).map(r => r.id)).toEqual(['att-1']);
  });
  it('calculates attendance excluding excused records', async () => {
    const row = { id: 'att-1', enrollmentId: 'EN001', studentId: 'ST001', subjectId: 'SB001', date: '2026-12-02', status: 'PRESENT' } as (typeof attendanceRepository.records)[number];
    attendanceRepository.records.push(row, { ...row, id: 'att-2', status: 'LATE' }, { ...row, id: 'att-3', status: 'ABSENT' }, { ...row, id: 'att-4', status: 'EXCUSED' });
    expect((await service.getDashboard()).statistics.attendancePercentage).toBe(66.67);
  });
  it('filters exams and results by consistent relationships', async () => {
    const exam = { id: 'exam-1', name: 'Synthetic exam', courseId: 'CR001', subjectId: 'SB001', examDate: '2026-12-02', startTime: '10:00', status: 'COMPLETED' } as (typeof examRepository.exams)[number];
    examRepository.exams.push(exam, { ...exam, id: 'exam-2', courseId: 'CR003' }, { ...exam, id: 'exam-3', subjectId: 'SB003' });
    const result = { id: 'result-1', examId: exam.id, enrollmentId: 'EN001', studentId: 'ST001', marksObtained: 80, totalMarks: 100, percentage: 80, grade: 'A', status: 'PASS' } as (typeof resultRepository.results)[number];
    resultRepository.results.push(result, { ...result, id: 'result-2', studentId: 'ST003' }, { ...result, id: 'result-3', examId: 'exam-2' }, { ...result, id: 'result-4', enrollmentId: 'EN002' });
    expect((await service.getResources('exams')).map(r => r.id)).toEqual(['exam-1']);
    expect((await service.getResources('results')).map(r => r.id)).toEqual(['result-1']);
    expect((await service.getDashboard()).statistics.passPercentage).toBe(100);
  });
  it('returns independent resource snapshots', async () => {
    const rows = await service.getResources('courses');
    rows[0]!.name = 'Changed';
    expect((await service.getResources('courses'))[0]?.name).toBe('Computer Science');
  });
  it('rejects inactive teacher', async () => {
    teacherRepository.teachers.find(t => t.id === 'TCH001')!.status = 'INACTIVE';
    await expect(service.getDashboard()).rejects.toThrow('No active teacher profile linked to this account.');
  });
  it('rejects missing teacher profile', async () => {
    const index = teacherRepository.teachers.findIndex(t => t.id === 'TCH001');
    teacherRepository.teachers.splice(index, 1);
    await expect(service.getResources('courses')).rejects.toThrow('No active teacher profile linked to this account.');
  });
  it.each(['ADMIN', 'STUDENT'] as const)('rejects %s', async role => {
    await loginAs(role);
    await expect(service.getDashboard()).rejects.toThrow('Teacher access required.');
    await expect(service.getResources('students')).rejects.toThrow('Teacher access required.');
  });
  it('rejects unauthenticated access', async () => {
    await useAuthStore.getState().reset();
    await expect(service.getDashboard()).rejects.toThrow('Teacher access required.');
  });
});
