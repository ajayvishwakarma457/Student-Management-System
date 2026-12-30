import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import StudentProfilePage from '../../src/features/student-portal/pages/StudentProfilePage';
import { studentPortalService } from '../../src/features/student-portal/services/student-portal.service';
import type { StudentBasicProfile, StudentDetailedProfile } from '../../src/features/student-portal/types/student-portal.types';
import { queryKeys } from '../../src/constants/query-keys';
import { ApiError } from '../../src/utils/api-error';

type AuthState = {
  user: { id: string; role: string } | null;
  status: string;
};

const mocks = vi.hoisted(() => ({
  state: { user: { id: 'auth-a', role: 'STUDENT' }, status: 'authenticated' } as AuthState,
  env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: false },
  get: vi.fn(),
}));

vi.mock('../../src/services/api.service', () => ({
  apiService: { get: mocks.get },
}));

vi.mock('../../src/config/env', () => ({ env: mocks.env }));

vi.mock('../../src/stores', () => ({
  useAuthStore: Object.assign(
    (selector: (state: AuthState) => unknown) => selector(mocks.state),
    { getState: () => mocks.state },
  ),
}));

const BASIC = '/student/profile';
const DETAILED = '/student/student-profile';
const timestamp = '2026-12-09T00:00:00.000Z';

// Synthetic fixtures: auth account IDs and student record IDs are intentionally distinct.
const basic: StudentBasicProfile = {
  _id: 'student-a',
  studentCode: 'TEST001',
  firstName: 'Aarav',
  lastName: 'Example',
  email: 'aarav@example.test',
  phone: '0000000001',
  admissionDate: timestamp,
  status: 'ACTIVE',
  createdAt: timestamp,
  updatedAt: timestamp,
};
const detailed: StudentDetailedProfile = {
  _id: 'detail-a',
  studentId: basic._id,
  dateOfBirth: '2005-06-15T00:00:00.000Z',
  gender: 'MALE',
  guardianName: 'Guardian A',
  guardianPhone: '0000000002',
  address: {
    street: 'Sample Street',
    city: 'Sample City',
    state: 'Sample State',
    country: 'India',
    postalCode: '400000',
  },
  createdAt: timestamp,
  updatedAt: timestamp,
};
const other: StudentBasicProfile = {
  ...basic,
  _id: 'student-b',
  studentCode: 'TEST002',
  firstName: 'Meera',
  email: 'meera@example.test',
  phone: undefined,
};
const response = <T,>(data: T) => ({ success: true, message: 'OK', data });
const missing = () => new ApiError('Student profile not found', 'NOT_FOUND', 404);
const networkError = () => new ApiError('Unable to connect to the server.', 'NETWORK_ERROR');
const pending = () => new Promise<never>(() => {});

let client: QueryClient;
let getBasic: () => Promise<unknown>;
let getDetailed: () => Promise<unknown>;

function page() {
  return <QueryClientProvider client={client}><StudentProfilePage /></QueryClientProvider>;
}

function requestCount(path: string) {
  return mocks.get.mock.calls.filter(([url]) => url === path).length;
}

function field(label: string) {
  const value = screen.getByText(label, { selector: 'dt', exact: true }).nextElementSibling;
  if (!value || value.tagName !== 'DD') throw new Error(`Missing value for ${label}`);
  return value;
}

beforeEach(() => {
  mocks.state = { user: { id: 'auth-a', role: 'STUDENT' }, status: 'authenticated' };
  mocks.env.ENABLE_MOCK_AUTH = false;
  getBasic = async () => response(basic);
  getDetailed = async () => response(detailed);
  mocks.get.mockReset().mockImplementation((url: string) => {
    if (url === BASIC) return getBasic();
    if (url === DETAILED) return getDetailed();
    throw new Error(`Unexpected API request: ${url}`);
  });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
});

describe('Student Profile API service', () => {
  it('unwraps the basic profile and forwards the abort signal', async () => {
    const signal = new AbortController().signal;
    expect(await studentPortalService.getBasicProfile(signal)).toEqual(basic);
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith(BASIC, { signal });
  });

  it('unwraps the detailed profile and forwards the abort signal', async () => {
    const signal = new AbortController().signal;
    expect(await studentPortalService.getDetailedProfile(signal)).toEqual(detailed);
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith(DETAILED, { signal });
  });

  it('converts detailed 404 to null without calling the legacy service', async () => {
    const legacy = vi.spyOn(studentPortalService, 'getProfile');
    getDetailed = async () => { throw missing(); };
    expect(await studentPortalService.getDetailedProfile()).toBeNull();
    expect(legacy).not.toHaveBeenCalled();
    expect(requestCount(DETAILED)).toBe(1);
  });

  it('propagates basic 404 rather than treating it as an optional profile', async () => {
    const error = missing();
    getBasic = async () => { throw error; };
    await expect(studentPortalService.getBasicProfile()).rejects.toBe(error);
  });

  it.each([
    new ApiError('Unauthorized', 'UNAUTHORIZED', 401),
    new ApiError('Forbidden', 'FORBIDDEN', 403),
    new ApiError('Server error', 'SERVER_ERROR', 500),
    networkError(),
  ])('propagates detailed $code without mock fallback', async error => {
    const legacy = vi.spyOn(studentPortalService, 'getProfile');
    getDetailed = async () => { throw error; };
    await expect(studentPortalService.getDetailedProfile()).rejects.toBe(error);
    expect(legacy).not.toHaveBeenCalled();
  });
});

describe('Student Profile UI — real service and query hooks, mocked API transport', () => {
  it('fetches both endpoints and renders student, guardian and address information', async () => {
    render(page());
    await screen.findByText('Guardian A');
    expect(screen.getByRole('heading', { name: 'Aarav Example' })).toBeInTheDocument();
    expect(field('Student Code')).toHaveTextContent('TEST001');
    expect(field('Email Address')).toHaveTextContent(basic.email);
    expect(field('Phone Number')).toHaveTextContent(basic.phone!);
    expect(field('Role')).toHaveTextContent('STUDENT');
    expect(field('Status')).toHaveTextContent('ACTIVE');
    expect(field('Gender')).toHaveTextContent('MALE');
    expect(field('Guardian Phone')).toHaveTextContent(detailed.guardianPhone!);
    expect(field('Street')).toHaveTextContent('Sample Street');
    expect(field('City')).toHaveTextContent('Sample City');
    expect(field('State')).toHaveTextContent('Sample State');
    expect(field('Country')).toHaveTextContent('India');
    expect(field('Postal Code')).toHaveTextContent('400000');
    expect(mocks.get).toHaveBeenCalledWith(BASIC, { signal: expect.any(AbortSignal) });
    expect(mocks.get).toHaveBeenCalledWith(DETAILED, { signal: expect.any(AbortSignal) });
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it('formats dates using IST, including a UTC date boundary', async () => {
    getBasic = async () => response({ ...basic, admissionDate: '2026-12-08T20:00:00Z' });
    render(page());
    await screen.findByText('Guardian A');
    expect(field('Admission Date')).toHaveTextContent('09 Dec 2026');
    expect(field('Date of Birth')).toHaveTextContent('15 Jun 2005');
  });

  it('uses a dash for missing optional fields and malformed dates', async () => {
    getBasic = async () => response({ ...basic, phone: undefined, admissionDate: 'invalid' });
    getDetailed = async () => response({ ...detailed, dateOfBirth: 'invalid', gender: undefined, address: undefined, guardianName: undefined, guardianPhone: '   ' });
    render(page());
    await screen.findByText('Address Information');
    for (const label of ['Phone Number', 'Admission Date', 'Date of Birth', 'Gender', 'Guardian Name', 'Guardian Phone', 'Street', 'City', 'State', 'Country', 'Postal Code']) {
      expect(field(label).textContent).toBe('—');
    }
  });

  it('shows the missing-details empty state while basic information remains visible', async () => {
    getDetailed = async () => { throw missing(); };
    render(page());
    expect(await screen.findByText('Detailed profile not available')).toBeInTheDocument();
    expect(field('Student Code')).toHaveTextContent('TEST001');
    expect(screen.queryByText('Guardian A')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try Again' })).not.toBeInTheDocument();
  });

  it('shows the initial loading state until the basic profile resolves', async () => {
    let resolve!: (value: unknown) => void;
    getBasic = () => new Promise(r => { resolve = r; });
    render(page());
    expect(screen.getByText('Loading page...')).toBeInTheDocument();
    expect(screen.queryByText('Aarav Example')).not.toBeInTheDocument();
    await waitFor(() => expect(requestCount(BASIC)).toBe(1));
    resolve(response(basic));
    expect(await screen.findByRole('heading', { name: 'Aarav Example' })).toBeInTheDocument();
    await screen.findByText('Guardian A');
    expect(screen.queryByText('Loading page...')).not.toBeInTheDocument();
  });

  it('shows independent loading for detailed information', async () => {
    let resolve!: (value: unknown) => void;
    getDetailed = () => new Promise(r => { resolve = r; });
    render(page());
    await screen.findByRole('heading', { name: 'Aarav Example' });
    expect(screen.getByText('Loading page...')).toBeInTheDocument();
    expect(screen.queryByText('Guardian A')).not.toBeInTheDocument();
    resolve(response(detailed));
    expect(await screen.findByText('Guardian A')).toBeInTheDocument();
    expect(screen.queryByText('Loading page...')).not.toBeInTheDocument();
  });

  it('shows a basic error and retries only that endpoint', async () => {
    getBasic = async () => { throw networkError(); };
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load student profile');
    expect(screen.queryByText('Aarav Example')).not.toBeInTheDocument();
    await waitFor(() => expect(requestCount(DETAILED)).toBe(1));
    getBasic = async () => response(basic);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Guardian A')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(requestCount(BASIC)).toBe(2);
    expect(requestCount(DETAILED)).toBe(1);
  });

  it('shows a partial error and retries only the detailed endpoint', async () => {
    getDetailed = async () => { throw networkError(); };
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load personal information');
    expect(field('Student Code')).toHaveTextContent('TEST001');
    expect(screen.queryByText('Guardian A')).not.toBeInTheDocument();
    getDetailed = async () => response(detailed);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Guardian A')).toBeInTheDocument();
    expect(field('City')).toHaveTextContent('Sample City');
    expect(field('Student Code')).toHaveTextContent('TEST001');
    expect(requestCount(BASIC)).toBe(1);
    expect(requestCount(DETAILED)).toBe(2);
  });

  it('does not render details associated with a different student ID', async () => {
    getDetailed = async () => response({ ...detailed, studentId: other._id });
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to verify personal information');
    expect(field('Student Code')).toHaveTextContent('TEST001');
    expect(screen.queryByText('Guardian A')).not.toBeInTheDocument();
    expect(screen.queryByText('Address Information')).not.toBeInTheDocument();
    getDetailed = async () => response(detailed);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Guardian A')).toBeInTheDocument();
    expect(requestCount(BASIC)).toBe(2);
    expect(requestCount(DETAILED)).toBe(2);
  });

  it.each(['ADMIN', 'TEACHER'])('does not fetch or expose profile data for %s', role => {
    mocks.state.user = { id: 'wrong-role', role };
    render(page());
    expect(screen.getByRole('alert')).toHaveTextContent('Student access required');
    expect(screen.queryByRole('button', { name: 'Try Again' })).not.toBeInTheDocument();
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('does not fetch without an authenticated user', () => {
    mocks.state = { user: null, status: 'unauthenticated' };
    render(page());
    expect(screen.getByRole('alert')).toHaveTextContent('Student access required');
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('does not fetch for an empty student auth ID', () => {
    mocks.state.user = { id: '', role: 'STUDENT' };
    render(page());
    expect(screen.getByRole('alert')).toHaveTextContent('Student access required');
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('does not fall back to the mock profile in mock-auth mode', () => {
    mocks.env.ENABLE_MOCK_AUTH = true;
    const legacy = vi.spyOn(studentPortalService, 'getProfile');
    render(page());
    expect(screen.getByRole('alert')).toHaveTextContent('Student access required');
    expect(mocks.get).not.toHaveBeenCalled();
    expect(legacy).not.toHaveBeenCalled();
  });

  it('isolates cached profiles by auth identity during account switching', async () => {
    const { rerender } = render(page());
    await screen.findByText('Guardian A');
    const root = queryKeys.studentPortal.all;
    expect(client.getQueryData([...root, 'basic-profile', 'auth-a'])).toEqual(basic);
    expect(client.getQueryData([...root, 'detailed-profile', 'auth-a'])).toEqual(detailed);

    let resolve!: (value: unknown) => void;
    getBasic = () => new Promise(r => { resolve = r; });
    getDetailed = async () => { throw missing(); };
    mocks.state.user = { id: 'auth-b', role: 'STUDENT' };
    rerender(page());
    expect(screen.getByText('Loading page...')).toBeInTheDocument();
    expect(screen.queryByText('Guardian A')).not.toBeInTheDocument();
    expect(screen.queryByText('Aarav Example')).not.toBeInTheDocument();
    await waitFor(() => expect(requestCount(BASIC)).toBe(2));
    resolve(response(other));
    expect(await screen.findByRole('heading', { name: 'Meera Example' })).toBeInTheDocument();
    expect(await screen.findByText('Detailed profile not available')).toBeInTheDocument();
    expect(field('Student Code')).toHaveTextContent('TEST002');
    expect(screen.queryByText('Guardian A')).not.toBeInTheDocument();
    expect(client.getQueryData([...root, 'basic-profile', 'auth-b'])).toEqual(other);
    expect(client.getQueryData([...root, 'detailed-profile', 'auth-b'])).toBeNull();
  });

  it('hides cached profile data after authentication is removed', async () => {
    const { rerender } = render(page());
    await screen.findByText('Guardian A');
    mocks.state = { user: null, status: 'unauthenticated' };
    getBasic = pending;
    getDetailed = pending;
    rerender(page());
    expect(screen.getByRole('alert')).toHaveTextContent('Student access required');
    expect(screen.queryByText('Guardian A')).not.toBeInTheDocument();
    expect(screen.queryByText('Aarav Example')).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });
});
