import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { resetTestData } from '../utils/reset-test-data';
import type { StudentDashboard } from '../../src/features/student-portal/types/student-portal.types';

type TestAuth = {
  user: { id: string; email: string; role: 'STUDENT' | 'ADMIN' | 'TEACHER' } | null;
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
import StudentDashboardPage from '../../src/features/student-portal/pages/StudentDashboardPage';
import StudentCoursesPage from '../../src/features/student-portal/pages/StudentCoursesPage';
import StudentAttendancePage from '../../src/features/student-portal/pages/StudentAttendancePage';
import StudentExamsPage from '../../src/features/student-portal/pages/StudentExamsPage';
import StudentResultsPage from '../../src/features/student-portal/pages/StudentResultsPage';
import StudentProfilePage from '../../src/features/student-portal/pages/StudentProfilePage';
import { studentPortalService as service } from '../../src/features/student-portal/services/student-portal.service';
import { studentRepository } from '../../src/mocks/student.repository';
import { enrollmentRepository } from '../../src/mocks/enrollment.repository';
import { attendanceRepository } from '../../src/mocks/attendance.repository';
import { examRepository } from '../../src/mocks/exam.repository';
import { resultRepository } from '../../src/mocks/result.repository';

let client: QueryClient;

function loginAs(role: 'STUDENT' | 'ADMIN' | 'TEACHER') {
  mocks.auth = {
    user: { id: 'mock-' + role.toLowerCase() + '-001', role, email: role.toLowerCase() + '@example.com' },
    status: 'authenticated',
  };
}

function renderWithProviders(ui: ReactElement) {
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  resetTestData();
  mocks.env.ENABLE_MOCK_AUTH = true;
  loginAs('STUDENT');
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

type Attendance = (typeof attendanceRepository.records)[number];
type Exam = (typeof examRepository.exams)[number];
type Result = (typeof resultRepository.results)[number];
// Minimal synthetic fixtures for the fields consumed by the portal service.
function attendance(id: string, status: Attendance['status'], overrides: Partial<Attendance> = {}) {
    attendanceRepository.records.push({ id, status, studentId: 'ST001', enrollmentId: 'EN001', subjectId: 'SB001', date: '2026-12-02', ...overrides } as Attendance);
}
function exam(id: string, overrides: Partial<Exam> = {}) {
    examRepository.exams.push({ id, name: `Exam ${id}`, courseId: 'CR001', subjectId: 'SB001', examDate: '2035-01-02', startTime: '10:00', status: 'SCHEDULED', ...overrides } as Exam);
}
function result(id: string, examId: string, overrides: Partial<Result> = {}) {
    resultRepository.results.push({ id, examId, studentId: 'ST001', enrollmentId: 'EN001', marksObtained: 80, totalMarks: 100, percentage: 80, grade: 'A', status: 'PASS', ...overrides } as Result);
}

describe('Student portal UI and service', () => {
    it.each([
        [StudentCoursesPage, 'My Courses'],
        [StudentAttendancePage, 'My Attendance'],
        [StudentExamsPage, 'My Examinations'],
        [StudentProfilePage, 'My Profile'],
    ] as const)('renders portal page %#', async (Page, title) => {
        renderWithProviders(<Page />);
        expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    });
    it('renders results controls', async () => {
        renderWithProviders(<StudentResultsPage />);
        expect(await screen.findByRole('button', { name: 'My Report Card' })).toBeInTheDocument();
    });
    it('shows only enrolled courses in the UI', async () => {
        renderWithProviders(<StudentCoursesPage />);
        expect(await screen.findByText('Computer Science')).toBeInTheDocument();
        expect(screen.getByText('Web Development')).toBeInTheDocument();
        expect(screen.queryByText('Mathematics')).not.toBeInTheDocument();
    });
    it('returns only own enrollment rows', async () => {
        expect((await service.getResources('courses')).map(x => x.id)).toEqual(['EN001', 'EN002']);
    });
    it('retains historical course rows', async () => {
        enrollmentRepository.enrollments[0].status = 'CANCELLED';
        expect(await service.getResources('courses')).toHaveLength(2);
    });
    it('handles no enrollments', async () => {
        enrollmentRepository.enrollments.splice(0);
        expect(await service.getResources('courses')).toEqual([]);
    });
    it('returns basic profile and authenticated email', async () => {
        expect(await service.getProfile()).toEqual({ id: 'ST001', name: 'Rahul Sharma', rollNumber: 'ROLL001', email: 'student@example.com', status: 'ACTIVE' });
    });
    it('rejects inactive student', async () => {
        studentRepository.students[0].status = 'INACTIVE';
        await expect(service.getResources('courses')).rejects.toThrow('No active student profile linked to this account.');
    });
    it('rejects missing student', async () => {
        studentRepository.students.splice(0, 1);
        await expect(service.getProfile()).rejects.toThrow('No active student profile linked to this account.');
    });
    it('isolates attendance and rejects mismatched relationships', async () => {
        attendance('A1', 'PRESENT');
        attendance('A2', 'PRESENT', { studentId: 'ST002', enrollmentId: 'EN003' });
        attendance('A3', 'PRESENT', { enrollmentId: 'EN002' });
        expect((await service.getResources('attendance')).map(x => x.id)).toEqual(['A1']);
    });
    it('returns all attendance statuses for owned records', async () => {
        attendance('A1', 'PRESENT'); attendance('A2', 'LATE'); attendance('A3', 'ABSENT'); attendance('A4', 'EXCUSED');
        expect((await service.getResources('attendance')).map(r => r.status)).toEqual(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED']);
    });
    it('returns excused attendance records', async () => {
        attendance('A1', 'EXCUSED');
        expect((await service.getResources('attendance')).map(r => r.status)).toEqual(['EXCUSED']);
    });
    it('filters cancelled, unrelated and pre-enrollment exams', async () => {
        exam('E1'); exam('E2', { status: 'CANCELLED' }); exam('E3', { courseId: 'CR003' }); exam('E4', { examDate: '2026-11-30' });
        expect((await service.getResources('exams')).map(x => x.id)).toEqual(['E1']);
    });
    it('isolates results by student and enrollment relationship', async () => {
        exam('E1', { status: 'COMPLETED' });
        result('R1', 'E1'); result('R2', 'E1', { studentId: 'ST002', enrollmentId: 'EN003' }); result('R3', 'E1', { enrollmentId: 'EN002' }); result('R4', 'missing');
        expect((await service.getResources('results')).map(x => x.id)).toEqual(['R1']);
        expect((await service.getReportCard()).items.map(x => x.id)).toEqual(['R1']);
    });
    it('calculates weighted report card percentage', async () => {
        exam('E1', { status: 'COMPLETED' }); exam('E2', { status: 'COMPLETED' });
        result('R1', 'E1'); result('R2', 'E2', { totalMarks: 50, marksObtained: 10, percentage: 20, grade: 'F', status: 'FAIL' });
        expect(await service.getReportCard()).toMatchObject({ totalMarks: 150, marksObtained: 90, percentage: 60, passedExams: 1, failedExams: 1, status: 'FAIL' });
    });
    it('returns PASS when all results pass', async () => {
        exam('E1', { status: 'COMPLETED' }); result('R1', 'E1');
        expect(await service.getReportCard()).toMatchObject({ status: 'PASS', percentage: 80 });
    });
    it('handles empty attendance and results', async () => {
        expect(await service.getReportCard()).toMatchObject({ items: [], percentage: null, status: 'PENDING' });
        expect(await service.getResources('attendance')).toEqual([]);
    });
    it('returns independent resource snapshots', async () => {
        const rows = await service.getResources('courses'); rows[0].name = 'Changed';
        expect((await service.getResources('courses'))[0].name).toBe('Computer Science');
    });
});

describe('Student portal access control', () => {
    it.each(['ADMIN', 'TEACHER'] as const)('rejects %s across service methods', async role => {
        await loginAs(role);
        await expect(service.getResources('courses')).rejects.toThrow('Student access required.');
        await expect(service.getProfile()).rejects.toThrow('Student access required.');
        await expect(service.getReportCard()).rejects.toThrow('Student access required.');
    });
    it('rejects unauthenticated access', async () => {
        mocks.auth = { user: null, status: 'unauthenticated' };
        await expect(service.getResources('courses')).rejects.toThrow('Student access required.');
    });
});

const apiDashboard: StudentDashboard = {
  studentId: 'student-profile-1',
  studentName: 'API Student',
  statistics: {
    totalCourses: 1, totalSubjects: 1, totalAttendance: 1,
    attendancePercentage: 100, upcomingExams: 0, totalResults: 0,
    passedExams: 0, failedExams: 0, overallPercentage: null,
  },
  courses: [{ id: 'course-1', name: 'Backend Development',
    details: 'CRS001', description: 'Learn Node.js', status: 'ACTIVE' }],
  exams: [],
  performance: [],
};
function response(data: StudentDashboard) {
  return { success: true, message: 'Resource retrieved successfully', data };
}
describe('Student dashboard API integration', () => {
  beforeEach(() => {
    mocks.env.ENABLE_MOCK_AUTH = false;
    mocks.auth = { user: { id: 'real-student-1', role: 'STUDENT', email: 'student@example.com' }, status: 'authenticated' };
    mocks.get.mockResolvedValue(response(apiDashboard));
  });

  it('renders API data through the real hook and service', async () => {
    renderWithProviders(<StudentDashboardPage />);
    expect(await screen.findByRole('heading', { name: 'Welcome, API Student' })).toBeInTheDocument();
    expect(screen.getByText('Backend Development')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.queryByText('Computer Science')).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expect(mocks.get).toHaveBeenCalledWith('/student/dashboard', { signal: expect.any(AbortSignal) });
  });

  it('does not use legacy student repositories for dashboard data', async () => {
    studentRepository.students.splice(0);
    enrollmentRepository.enrollments.splice(0);
    renderWithProviders(<StudentDashboardPage />);
    expect(await screen.findByRole('heading', { name: 'Welcome, API Student' })).toBeInTheDocument();
    expect(screen.getByText('Backend Development')).toBeInTheDocument();
  });

  it('renders backend empty lists and null percentages without fabricated records', async () => {
    mocks.get.mockResolvedValueOnce(response({
      ...apiDashboard, studentName: 'New Student', courses: [], exams: [], performance: [],
      statistics: { totalCourses: 0, totalSubjects: 0, totalAttendance: 0,
        attendancePercentage: null, upcomingExams: 0, totalResults: 0,
        passedExams: 0, failedExams: 0, overallPercentage: null },
    }));
    renderWithProviders(<StudentDashboardPage />);
    expect(await screen.findByRole('heading', { name: 'Welcome, New Student' })).toBeInTheDocument();
    expect(screen.getByText('No enrollments available.')).toBeInTheDocument();
    expect(screen.getByText('No scheduled examinations.')).toBeInTheDocument();
    expect(screen.getByText('No examination results available.')).toBeInTheDocument();
    expect(screen.getAllByText('N/A')).toHaveLength(2);
    expect(screen.queryByText('Computer Science')).not.toBeInTheDocument();
  });

  it('recovers from a failed API request using the retry button', async () => {
    mocks.get.mockRejectedValueOnce(new Error('API unavailable'));
    renderWithProviders(<StudentDashboardPage />);
    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByRole('heading', { name: 'Welcome, API Student' })).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it('does not automatically load legacy resources in real mode', async () => {
    renderWithProviders(<StudentCoursesPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load courses');
    expect(mocks.get).not.toHaveBeenCalled();
    expect(screen.queryByText('Computer Science')).not.toBeInTheDocument();
  });
});
