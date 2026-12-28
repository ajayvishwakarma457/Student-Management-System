import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import StudentDashboardPage from
  '../../src/features/student-portal/pages/StudentDashboardPage';

import type { StudentDashboard } from
  '../../src/features/student-portal/types/student-portal.types';

const { useStudentDashboard, refetch } = vi.hoisted(() => ({
  useStudentDashboard: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('../../src/features/student-portal/hooks/useStudentPortal', () => ({
  useStudentDashboard,
}));

const dashboard: StudentDashboard = {
  studentId: 'student-profile-1',
  studentName: 'Test Student',
  statistics: {
    totalCourses: 2, totalSubjects: 4, totalAttendance: 12,
    attendancePercentage: 83.33, upcomingExams: 1, totalResults: 3,
    passedExams: 2, failedExams: 1, overallPercentage: 75,
  },
  courses: [{ id: 'course-1', name: 'Backend Development',
    details: 'CRS001', description: 'Learn Node.js', status: 'ACTIVE' }],
  exams: [{ id: "exam-1", name: "Final Examination", description: "Node.js Fundamentals", details: "30 Dec 2026", status: "SCHEDULED" }],
  performance: [],
};

function setQuery(overrides: {
  data?: StudentDashboard | undefined;
  isLoading?: boolean;
  isError?: boolean;
  error?: Error | null;
} = {}) {
  useStudentDashboard.mockReturnValue({
    data: dashboard,
    isLoading: false,
    isError: false,
    error: null,
    refetch,
    ...overrides,
  });
}

function expectStatistic(label: string, value: string) {
  const container = screen.getByText(label, { exact: true }).parentElement?.parentElement;
  expect(container).not.toBeNull();
  expect(within(container as HTMLElement).getByText(value, { exact: true })).toBeInTheDocument();
}

describe('StudentDashboardPage', () => {
  beforeEach(() => {
    useStudentDashboard.mockReset();
    refetch.mockReset();
    refetch.mockResolvedValue({ data: dashboard });
    setQuery();
  });

  it('renders the student welcome heading', () => {
    render(<StudentDashboardPage />);
    expect(screen.getByRole('heading', { name: 'Welcome, Test Student' })).toBeInTheDocument();
  });

  it('renders the four count statistics with their corresponding labels', () => {
    render(<StudentDashboardPage />);
    expectStatistic('Enrolled Courses', '2');
    expectStatistic('Total Subjects', '4');
    expectStatistic('Scheduled Exams', '1');
    expectStatistic('Passed Exams', '2');
  });

  it('renders attendance and pass percentages', () => {
    render(<StudentDashboardPage />);
    expectStatistic('Attendance', '83.33%');
    expectStatistic('Overall Percentage', '75%');
  });

  it('renders null percentages as N/A rather than zero', () => {
    setQuery({ data: { ...dashboard, statistics: {
      ...dashboard.statistics, attendancePercentage: null, overallPercentage: null,
    } } });
    render(<StudentDashboardPage />);
    expectStatistic('Attendance', 'N/A');
    expectStatistic('Overall Percentage', 'N/A');
  });

  it('renders actual zero percentages as 0%', () => {
    setQuery({ data: { ...dashboard, statistics: {
      ...dashboard.statistics, attendancePercentage: 0, overallPercentage: 0,
    } } });
    render(<StudentDashboardPage />);
    expectStatistic('Attendance', '0%');
    expectStatistic('Overall Percentage', '0%');
  });

  it('renders assigned courses with descriptions and statuses', () => {
    render(<StudentDashboardPage />);
    for (const course of dashboard.courses) {
      const description = screen.getByText(
        course.details
      );
      const row = description.parentElement?.parentElement as HTMLElement;
      expect(within(row).getByText(course.name)).toBeInTheDocument();
      expect(within(row).getByText(course.status, { exact: true })).toBeInTheDocument();
    }
    expect(screen.queryByText('No enrollments available.')).not.toBeInTheDocument();
  });

  it('renders upcoming examination details', () => {
    render(<StudentDashboardPage />);
    const exam = dashboard.exams[0]!;
    const row = screen.getByText(exam.name).parentElement as HTMLElement;
    expect(within(row).getByText(exam.details)).toBeInTheDocument();
    expect(within(row).getByText(exam.description)).toBeInTheDocument();
    expect(screen.queryByText('No scheduled examinations.')).not.toBeInTheDocument();
  });

  it('renders empty course and examination states', () => {
    setQuery({ data: { ...dashboard, courses: [], exams: [],
      statistics: { ...dashboard.statistics, totalCourses: 0, upcomingExams: 0 },
    } });
    render(<StudentDashboardPage />);
    expect(screen.getByText('No enrollments available.')).toBeInTheDocument();
    expect(screen.getByText('No scheduled examinations.')).toBeInTheDocument();
    expect(screen.getByText('No examination results available.')).toBeInTheDocument();
    expectStatistic('Enrolled Courses', '0');
    expectStatistic('Scheduled Exams', '0');
  });

  it('shows the loading state without dashboard data', () => {
    setQuery({ data: undefined, isLoading: true });
    render(<StudentDashboardPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading page...');
    expect(screen.queryByRole('heading', { name: 'Welcome, Test Student' })).not.toBeInTheDocument();
  });

  it('displays the API error and calls refetch when retry is clicked', () => {
    setQuery({ data: undefined, isError: true, error: new Error('Network unavailable') });
    render(<StudentDashboardPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load student dashboard');
    expect(screen.getByText('Network unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows an unavailable message when no error detail or data exists', () => {
    setQuery({ data: undefined });
    render(<StudentDashboardPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the requested data.');
  });
});
