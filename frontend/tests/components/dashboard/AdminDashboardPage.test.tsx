import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  render,
  screen,
  within,
  fireEvent,
} from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  useAdminDashboard: vi.fn(),

  refetch: vi.fn(),

  env: {
    IS_DEVELOPMENT: true,
    ENABLE_MOCK_AUTH: false,
  },

  authState: {
    user: {
      id: 'admin-001',
      name: 'System Admin',
      role: 'ADMIN',
    },
  },
}));

vi.mock('../../../src/config/env', () => ({
  env: mocks.env,
}));

vi.mock('../../../src/stores', () => ({
  useAuthStore: (
    selector: (state: typeof mocks.authState) => unknown
  ) => selector(mocks.authState),
}));

vi.mock(
  '../../../src/features/dashboard/hooks/useAdminDashboard',
  () => ({
    useAdminDashboard: mocks.useAdminDashboard,
  })
);

// Isolate page behaviour from chart rendering.

vi.mock(
  '../../../src/features/dashboard/components/EnrollmentChart',
  () => ({
    default: () => null,
  })
);

vi.mock(
  '../../../src/features/dashboard/components/StudentDistributionChart',
  () => ({
    default: () => null,
  })
);

vi.mock(
  '../../../src/features/dashboard/components/AttendanceChart',
  () => ({
    default: () => null,
  })
);

vi.mock(
  '../../../src/features/dashboard/components/ExamPerformanceChart',
  () => ({
    default: () => null,
  })
);

vi.mock(
  '../../../src/features/dashboard/components/QuickActions',
  () => ({
    default: () => null,
  })
);

import AdminDashboardPage from
  '../../../src/features/dashboard/pages/AdminDashboardPage';

import { dashboardMock } from
  '../../../src/features/dashboard/mocks/dashboard.mock';

import type { AdminDashboardData } from
  '../../../src/features/dashboard/types/dashboard.types';

interface DashboardQueryState {
  data: AdminDashboardData | undefined;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  dataUpdatedAt: number;
}

function setupDashboard(
  overrides: Partial<DashboardQueryState> = {}
) {
  mocks.useAdminDashboard.mockReturnValue({
    data: structuredClone(dashboardMock),

    isLoading: false,

    isError: false,

    isFetching: false,

    dataUpdatedAt: new Date(
      '2026-12-27T10:00:00Z'
    ).getTime(),

    refetch: mocks.refetch,

    ...overrides,
  });

  return render(<AdminDashboardPage />);
}

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    mocks.useAdminDashboard.mockReset();

    mocks.refetch.mockReset();

    mocks.refetch.mockResolvedValue({});

    mocks.env.IS_DEVELOPMENT = true;

    mocks.env.ENABLE_MOCK_AUTH = false;
  });

  it('should render the dashboard heading and welcome message', () => {
    setupDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Admin Dashboard',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Welcome back, System Admin.'
      )
    ).toBeInTheDocument();
  });

  it('should render all six dashboard summary metrics', () => {
    setupDashboard();

    const statistics = within(
      screen.getByRole('region', {
        name: 'Dashboard statistics',
      })
    );

    expect(
      statistics.getByText('Total Students')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('1,250')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('Total Teachers')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('48')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('Total Courses')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('24')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('Total Subjects')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('86')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('Active Enrollments')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('1,180')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('Attendance Rate')
    ).toBeInTheDocument();

    expect(
      statistics.getByText('96%')
    ).toBeInTheDocument();
  });

  it.each([
    { rate: null, expected: 'N/A' },
    { rate: 0, expected: '0%' },
  ])(
    'should display attendance rate $rate as $expected',
    ({ rate, expected }) => {
      const data = structuredClone(dashboardMock);

      data.summary.attendanceRate = rate;

      setupDashboard({ data });

      const statistics = within(
        screen.getByRole('region', {
          name: 'Dashboard statistics',
        })
      );

      expect(
        statistics.getByText(expected)
      ).toBeInTheDocument();
    }
  );

  it('should hide the synthetic warning in real API mode', () => {
    setupDashboard();

    expect(
      screen.queryByText(
        'Development dashboard — synthetic data only.'
      )
    ).not.toBeInTheDocument();
  });

  it('should display the warning in development mock mode', () => {
    mocks.env.ENABLE_MOCK_AUTH = true;

    setupDashboard();

    expect(
      screen.getByText(
        'Development dashboard — synthetic data only.'
      )
    ).toBeInTheDocument();
  });

  it('should render the initial loading skeleton', () => {
    setupDashboard({
      data: undefined,
      isLoading: true,
      isFetching: true,
    });

    expect(
      screen.getByText('Loading admin dashboard')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Dashboard statistics',
      })
    ).not.toBeInTheDocument();
  });

  it('should show the API error and support retry', () => {
    setupDashboard({
      data: undefined,
      isError: true,
    });

    expect(
      screen.getByText('Unable to load dashboard')
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try Again',
      })
    );

    expect(
      mocks.refetch
    ).toHaveBeenCalledTimes(1);
  });

  it('should manually refresh dashboard data', () => {
    setupDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Refresh',
      })
    );

    expect(
      mocks.refetch
    ).toHaveBeenCalledTimes(1);
  });

  it('should disable refresh while fetching', () => {
    setupDashboard({
      isFetching: true,
    });

    expect(
      screen.getByRole('button', {
        name: 'Refresh',
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('region', {
        name: 'Dashboard statistics',
      })
    ).toBeInTheDocument();
  });

  it('should retain existing data when refresh fails', () => {
    setupDashboard({
      isError: true,
    });

    expect(
      screen.getByText(
        'Refresh failed. Previously loaded data is displayed.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('region', {
        name: 'Dashboard statistics',
      })
    ).toBeInTheDocument();
  });

  it('should render empty recent-record sections', () => {
    const data = structuredClone(dashboardMock);

    data.recentStudents = [];

    data.upcomingExams = [];

    data.recentActivities = [];

    setupDashboard({ data });

    expect(
      screen.getByText('No recent students')
    ).toBeInTheDocument();

    expect(
      screen.getByText('No upcoming exams')
    ).toBeInTheDocument();

    expect(
      screen.getByText('No recent activities')
    ).toBeInTheDocument();
  });
});