import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import TeacherDashboardPage from
  '../../src/features/teacher-portal/pages/TeacherDashboardPage';

import type { TeacherDashboard } from
  '../../src/features/teacher-portal/types/teacher-portal.types';

const { useTeacherDashboard, refetch } = vi.hoisted(() => ({
  useTeacherDashboard: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('../../src/features/teacher-portal/hooks/useTeacherPortal', () => ({
  useTeacherDashboard,
}));

const dashboard: TeacherDashboard = {
  teacherId: 'teacher-1',
  teacherName: 'Test Teacher',
  statistics: {
    totalCourses: 2,
    totalSubjects: 4,
    totalStudents: 12,
    totalExams: 3,
    scheduledExams: 1,
    totalResults: 6,
    attendancePercentage: 83.33,
    passPercentage: 75,
  },
  courses: [
    { id: 'course-1', name: 'Backend Development', course: 'CRS001',
      description: '3 subjects', status: 'ACTIVE' },
    { id: 'course-2', name: 'Web Development', course: 'CRS002',
      description: '1 subject', status: 'INACTIVE' },
  ],
  upcomingExams: [
    { id: 'exam-1', name: 'Final Examination', course: 'Backend Development',
      description: '30 Dec 2026, 10:00 am IST', status: 'SCHEDULED' },
  ],
};

function setQuery(overrides: {
  data?: TeacherDashboard | undefined;
  isLoading?: boolean;
  isError?: boolean;
  error?: Error | null;
} = {}) {
  useTeacherDashboard.mockReturnValue({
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

describe('TeacherDashboardPage', () => {
  beforeEach(() => {
    useTeacherDashboard.mockReset();
    refetch.mockReset();
    refetch.mockResolvedValue({ data: dashboard });
    setQuery();
  });

  it('renders the teacher welcome heading', () => {
    render(<TeacherDashboardPage />);
    expect(screen.getByRole('heading', { name: 'Welcome, Test Teacher' })).toBeInTheDocument();
  });

  it('renders all six numeric statistics with their corresponding labels', () => {
    render(<TeacherDashboardPage />);
    expectStatistic('Assigned Courses', '2');
    expectStatistic('Total Subjects', '4');
    expectStatistic('Total Students', '12');
    expectStatistic('Total Exams', '3');
    expectStatistic('Scheduled Exams', '1');
    expectStatistic('Recorded Results', '6');
  });

  it('renders attendance and pass percentages', () => {
    render(<TeacherDashboardPage />);
    expectStatistic('Attendance Rate', '83.33%');
    expectStatistic('Pass Rate', '75%');
  });

  it('renders null percentages as N/A rather than zero', () => {
    setQuery({ data: { ...dashboard, statistics: {
      ...dashboard.statistics, attendancePercentage: null, passPercentage: null,
    } } });
    render(<TeacherDashboardPage />);
    expectStatistic('Attendance Rate', 'N/A');
    expectStatistic('Pass Rate', 'N/A');
  });

  it('renders actual zero percentages as 0%', () => {
    setQuery({ data: { ...dashboard, statistics: {
      ...dashboard.statistics, attendancePercentage: 0, passPercentage: 0,
    } } });
    render(<TeacherDashboardPage />);
    expectStatistic('Attendance Rate', '0%');
    expectStatistic('Pass Rate', '0%');
  });

  it('renders assigned courses with descriptions and statuses', () => {
    render(<TeacherDashboardPage />);
    for (const course of dashboard.courses) {
      const description = screen.getByText(
        course.course + ' · ' + course.description
      );
      const row = description.parentElement?.parentElement as HTMLElement;
      expect(within(row).getByText(course.name)).toBeInTheDocument();
      expect(within(row).getByText(course.status, { exact: true })).toBeInTheDocument();
    }
    expect(screen.queryByText('No courses assigned.')).not.toBeInTheDocument();
  });

  it('renders upcoming examination details', () => {
    render(<TeacherDashboardPage />);
    const exam = dashboard.upcomingExams[0]!;
    const row = screen.getByText(exam.name).parentElement?.parentElement as HTMLElement;
    expect(within(row).getByText(exam.course)).toBeInTheDocument();
    expect(within(row).getByText(exam.description)).toBeInTheDocument();
    expect(within(row).getByText('Scheduled')).toBeInTheDocument();
    expect(screen.queryByText('No scheduled examinations.')).not.toBeInTheDocument();
  });

  it('renders empty course and examination states', () => {
    setQuery({ data: { ...dashboard, courses: [], upcomingExams: [],
      statistics: { ...dashboard.statistics, totalCourses: 0, scheduledExams: 0 },
    } });
    render(<TeacherDashboardPage />);
    expect(screen.getByText('No courses assigned.')).toBeInTheDocument();
    expect(screen.getByText('No scheduled examinations.')).toBeInTheDocument();
    expectStatistic('Assigned Courses', '0');
    expectStatistic('Scheduled Exams', '0');
  });

  it('shows the loading state without dashboard data', () => {
    setQuery({ data: undefined, isLoading: true });
    render(<TeacherDashboardPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading page...');
    expect(screen.queryByRole('heading', { name: 'Welcome, Test Teacher' })).not.toBeInTheDocument();
  });

  it('displays the API error and calls refetch when retry is clicked', () => {
    setQuery({ data: undefined, isError: true, error: new Error('Network unavailable') });
    render(<TeacherDashboardPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load teacher dashboard');
    expect(screen.getByText('Network unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows an unavailable message when no error detail or data exists', () => {
    setQuery({ data: undefined });
    render(<TeacherDashboardPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Teacher dashboard unavailable.');
  });
});
