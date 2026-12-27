import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { resetTestData } from '../utils/reset-test-data';
import type { TeacherDashboard } from '../../src/features/teacher-portal/types/teacher-portal.types';

type TestAuth = {
  user: { id: string; role: 'TEACHER' | 'ADMIN' | 'STUDENT' } | null;
  status: 'authenticated' | 'unauthenticated';
};

const mocks = vi.hoisted(() => ({
  auth: { user: null, status: 'unauthenticated' } as TestAuth,
  env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: true },
  get: vi.fn(),
}));

vi.mock('../../src/config/env', () => ({ env: mocks.env }));
vi.mock('../../src/stores', () => ({
  useAuthStore: Object.assign(
    (selector: (state: TestAuth) => unknown) => selector(mocks.auth),
    { getState: () => mocks.auth }
  ),
}));
vi.mock('../../src/services/api.service', () => ({
  apiService: { get: mocks.get },
}));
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

let client: QueryClient;

function loginAs(role: 'TEACHER' | 'ADMIN' | 'STUDENT') {
  mocks.auth = {
    user: { id: 'mock-' + role.toLowerCase() + '-001', role },
    status: 'authenticated',
  };
}

function renderWithProviders(ui: ReactElement) {
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  resetTestData();
  mocks.env.ENABLE_MOCK_AUTH = true;
  loginAs('TEACHER');
  mocks.get.mockReset();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  resetTestData();
});

describe('Teacher portal pages', () => {
  it.each([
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
  });
  it('filters attendance by enrollment and subject ownership', async () => {
    const row = { id: 'att-1', enrollmentId: 'EN001', studentId: 'ST001', subjectId: 'SB001', date: '2026-12-02', status: 'PRESENT' } as (typeof attendanceRepository.records)[number];
    attendanceRepository.records.push(row, { ...row, id: 'att-2', studentId: 'ST003' }, { ...row, id: 'att-3', subjectId: 'SB003' });
    expect((await service.getResources('attendance')).map(r => r.id)).toEqual(['att-1']);
  });
  it('filters exams and results by consistent relationships', async () => {
    const exam = { id: 'exam-1', name: 'Synthetic exam', courseId: 'CR001', subjectId: 'SB001', examDate: '2026-12-02', startTime: '10:00', status: 'COMPLETED' } as (typeof examRepository.exams)[number];
    examRepository.exams.push(exam, { ...exam, id: 'exam-2', courseId: 'CR003' }, { ...exam, id: 'exam-3', subjectId: 'SB003' });
    const result = { id: 'result-1', examId: exam.id, enrollmentId: 'EN001', studentId: 'ST001', marksObtained: 80, totalMarks: 100, percentage: 80, grade: 'A', status: 'PASS' } as (typeof resultRepository.results)[number];
    resultRepository.results.push(result, { ...result, id: 'result-2', studentId: 'ST003' }, { ...result, id: 'result-3', examId: 'exam-2' }, { ...result, id: 'result-4', enrollmentId: 'EN002' });
    expect((await service.getResources('exams')).map(r => r.id)).toEqual(['exam-1']);
    expect((await service.getResources('results')).map(r => r.id)).toEqual(['result-1']);
  });
  it('returns independent resource snapshots', async () => {
    const rows = await service.getResources('courses');
    rows[0]!.name = 'Changed';
    expect((await service.getResources('courses'))[0]?.name).toBe('Computer Science');
  });
  it('rejects inactive teacher', async () => {
    teacherRepository.teachers.find(t => t.id === 'TCH001')!.status = 'INACTIVE';
    await expect(service.getResources('courses')).rejects.toThrow('No active teacher profile linked to this account.');
  });
  it('rejects missing teacher profile', async () => {
    const index = teacherRepository.teachers.findIndex(t => t.id === 'TCH001');
    teacherRepository.teachers.splice(index, 1);
    await expect(service.getResources('courses')).rejects.toThrow('No active teacher profile linked to this account.');
  });
  it.each(['ADMIN', 'STUDENT'] as const)('rejects %s', async role => {
    loginAs(role);
    await expect(service.getResources('courses')).rejects.toThrow('Teacher access required.');
    await expect(service.getResources('students')).rejects.toThrow('Teacher access required.');
  });
  it('rejects unauthenticated access', async () => {
    mocks.auth = { user: null, status: 'unauthenticated' };
    await expect(service.getResources('courses')).rejects.toThrow('Teacher access required.');
  });
});

// Dashboard calculations now belong to the backend, not the mock repositories.
const apiDashboard: TeacherDashboard = {
  teacherId: 'profile-1',
  teacherName: 'API Teacher',
  statistics: {
    totalCourses: 1, totalSubjects: 3, totalStudents: 12,
    totalExams: 2, scheduledExams: 1, totalResults: 2,
    attendancePercentage: 83.33, passPercentage: 50,
  },
  courses: [{ id: 'api-course', name: 'API Course', course: 'API001',
    description: '3 subjects', status: 'ACTIVE' }],
  upcomingExams: [{ id: 'api-exam', name: 'API Exam', course: 'API Course',
    description: '30 Dec 2026', status: 'SCHEDULED' }],
};

function response(data: TeacherDashboard) {
  return { success: true, message: 'Resource retrieved successfully', data };
}

describe('Teacher dashboard API integration', () => {
  beforeEach(() => {
    mocks.env.ENABLE_MOCK_AUTH = false;
    mocks.auth = { user: { id: 'real-teacher-1', role: 'TEACHER' }, status: 'authenticated' };
    mocks.get.mockResolvedValue(response(apiDashboard));
  });

  it('renders live-mode dashboard data through the real hook and service', async () => {
    renderWithProviders(<TeacherDashboardPage />);
    expect(await screen.findByRole('heading', { name: 'Welcome, API Teacher' })).toBeInTheDocument();
    expect(screen.getAllByText('API Course')).toHaveLength(2);
    expect(screen.getByText('API Exam')).toBeInTheDocument();
    expect(screen.getByText('83.33%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.queryByText('Computer Science')).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expect(mocks.get).toHaveBeenCalledWith('/teacher/dashboard', { signal: expect.any(AbortSignal) });
  });

  it('does not calculate statistics from legacy mock repositories', async () => {
    teacherRepository.teachers.splice(0);
    academicRepository.courses.splice(0);
    renderWithProviders(<TeacherDashboardPage />);
    expect(await screen.findByRole('heading', { name: 'Welcome, API Teacher' })).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('renders backend empty lists and null percentages without mock fallback', async () => {
    mocks.get.mockResolvedValueOnce(response({
      ...apiDashboard, courses: [], upcomingExams: [],
      statistics: { totalCourses: 0, totalSubjects: 0, totalStudents: 0,
        totalExams: 0, scheduledExams: 0, totalResults: 0,
        attendancePercentage: null, passPercentage: null },
    }));
    renderWithProviders(<TeacherDashboardPage />);
    expect(await screen.findByText('No courses assigned.')).toBeInTheDocument();
    expect(screen.getByText('No scheduled examinations.')).toBeInTheDocument();
    expect(screen.getAllByText('N/A')).toHaveLength(2);
    expect(screen.queryByText('Computer Science')).not.toBeInTheDocument();
  });

  it('recovers from a failed API request using the retry button', async () => {
    mocks.get.mockRejectedValueOnce(new Error('API unavailable'));
    renderWithProviders(<TeacherDashboardPage />);
    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByRole('heading', { name: 'Welcome, API Teacher' })).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it('does not enable legacy resource pages in real mode', async () => {
    renderWithProviders(<TeacherCoursesPage />);
    expect(await screen.findByText('Resource unavailable.')).toBeInTheDocument();
    expect(mocks.get).not.toHaveBeenCalled();
  });
});
