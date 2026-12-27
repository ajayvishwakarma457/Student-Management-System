import {
  describe,
  it,
  expect,
  vi,
} from 'vitest';

import {
  render,
  screen,
} from '@testing-library/react';

// Mock Recharts layout because jsdom does not
// provide real browser chart measurements.

vi.mock('recharts', () => ({
  ResponsiveContainer: () => (
    <div data-testid="dashboard-chart" />
  ),

  BarChart: () => null,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
  PieChart: () => null,
  Pie: () => null,
  Cell: () => null,
}));

import EnrollmentChart from
  '../../../src/features/dashboard/components/EnrollmentChart';

import StudentDistributionChart from
  '../../../src/features/dashboard/components/StudentDistributionChart';

import AttendanceChart from
  '../../../src/features/dashboard/components/AttendanceChart';

import ExamPerformanceChart from
  '../../../src/features/dashboard/components/ExamPerformanceChart';

// ==========================================
// Enrollment Chart
// ==========================================

describe('EnrollmentChart', () => {
  it('should display an empty state for an empty array', () => {
    render(
      <EnrollmentChart data={[]} />
    );

    expect(
      screen.getByText('No enrollments')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('dashboard-chart')
    ).not.toBeInTheDocument();
  });

  it('should display an empty state for zero enrollments', () => {
    render(
      <EnrollmentChart
        data={[
          { month: '2026-01', enrollments: 0 },
          { month: '2026-02', enrollments: 0 },
        ]}
      />
    );

    expect(
      screen.getByText('No enrollments')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('dashboard-chart')
    ).not.toBeInTheDocument();
  });

  it('should render the chart when enrollments exist', () => {
    render(
      <EnrollmentChart
        data={[
          { month: '2026-01', enrollments: 0 },
          { month: '2026-02', enrollments: 10 },
        ]}
      />
    );

    expect(
      screen.getByTestId('dashboard-chart')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('No enrollments')
    ).not.toBeInTheDocument();
  });
});

// ==========================================
// Student Distribution Chart
// ==========================================

describe('StudentDistributionChart', () => {
  it('should display an empty state for an empty array', () => {
    render(
      <StudentDistributionChart data={[]} />
    );

    expect(
      screen.getByText('No student distribution')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('dashboard-chart')
    ).not.toBeInTheDocument();
  });

  it('should display an empty state for zero student counts', () => {
    render(
      <StudentDistributionChart
        data={[
          { name: 'Computer Science', value: 0 },
          { name: 'Information Technology', value: 0 },
        ]}
      />
    );

    expect(
      screen.getByText('No student distribution')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('dashboard-chart')
    ).not.toBeInTheDocument();
  });

  it('should render the chart when student counts exist', () => {
    render(
      <StudentDistributionChart
        data={[
          { name: 'Computer Science', value: 10 },
        ]}
      />
    );

    expect(
      screen.getByTestId('dashboard-chart')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('No student distribution')
    ).not.toBeInTheDocument();
  });
});

// ==========================================
// Attendance Chart
// ==========================================

describe('AttendanceChart', () => {
  it('should display an empty state when no records exist', () => {
    render(
      <AttendanceChart
        data={{
          present: 0,
          absent: 0,
          late: 0,
        }}
      />
    );

    expect(
      screen.getByText('No attendance records')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('dashboard-chart')
    ).not.toBeInTheDocument();
  });

  it('should render the chart when attendance exists', () => {
    render(
      <AttendanceChart
        data={{
          present: 90,
          absent: 5,
          late: 5,
        }}
      />
    );

    expect(
      screen.getByTestId('dashboard-chart')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('No attendance records')
    ).not.toBeInTheDocument();
  });

  it('should render the chart when all students are absent', () => {
    render(
      <AttendanceChart
        data={{
          present: 0,
          absent: 10,
          late: 0,
        }}
      />
    );

    expect(
      screen.getByTestId('dashboard-chart')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('No attendance records')
    ).not.toBeInTheDocument();
  });
});

// ==========================================
// Exam Performance Chart
// ==========================================

describe('ExamPerformanceChart', () => {
  it('should display an empty state for an empty array', () => {
    render(
      <ExamPerformanceChart data={[]} />
    );

    expect(
      screen.getByText('No exam results')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('dashboard-chart')
    ).not.toBeInTheDocument();
  });

  it('should display an empty state when all result counts are zero', () => {
    render(
      <ExamPerformanceChart
        data={[
          {
            subject: 'Mathematics',
            passed: 0,
            failed: 0,
          },
        ]}
      />
    );

    expect(
      screen.getByText('No exam results')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('dashboard-chart')
    ).not.toBeInTheDocument();
  });

  it('should render the chart when exam results exist', () => {
    render(
      <ExamPerformanceChart
        data={[
          {
            subject: 'Mathematics',
            passed: 8,
            failed: 2,
          },
        ]}
      />
    );

    expect(
      screen.getByTestId('dashboard-chart')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('No exam results')
    ).not.toBeInTheDocument();
  });
});