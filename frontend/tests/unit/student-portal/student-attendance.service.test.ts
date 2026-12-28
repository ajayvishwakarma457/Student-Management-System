import { beforeEach, describe, expect, it, vi } from 'vitest';
import { studentPortalService } from '../../../src/features/student-portal/services/student-portal.service';
import { ApiError } from '../../../src/utils/api-error';
import { attendanceData, attendanceResponse } from '../../fixtures/student-attendance';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../../src/services/api.service', () => ({ apiService: { get } }));
vi.mock('../../../src/config/env', () => ({ env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: false } }));
vi.mock('../../../src/stores', () => ({ useAuthStore: { getState: () => { throw new Error('Live attendance should not read mock identity'); } } }));

describe('Student attendance API service', () => {
  beforeEach(() => { get.mockReset(); get.mockResolvedValue(attendanceResponse()); });
  it('calls the correct endpoint once with default params and unwraps data', async () => {
    expect(await studentPortalService.getAttendance()).toEqual(attendanceData());
    expect(get).toHaveBeenCalledExactlyOnceWith('/student/attendance', { params: {}, signal: undefined });
  });
  it('forwards all supported parameters and abort signal', async () => {
    const params = { page: 2, limit: 5, subjectId: '6b1943b9035bfcb139d752ba', status: 'PRESENT', fromDate: '2026-12-01', toDate: '2026-12-31', sortBy: 'date', sortOrder: 'asc' } as const;
    const signal = new AbortController().signal;
    await studentPortalService.getAttendance(params, signal);
    expect(get).toHaveBeenCalledExactlyOnceWith('/student/attendance', { params, signal });
  });
  it('preserves empty course data and zero pages', async () => {
    get.mockResolvedValue(attendanceResponse(attendanceData([])));
    expect(await studentPortalService.getAttendance()).toEqual(attendanceData([]));
  });
  it.each([
    new ApiError('Invalid query', 'VALIDATION_ERROR', 400),
    new ApiError('Unauthorized', 'UNAUTHORIZED', 401),
    new ApiError('Forbidden', 'FORBIDDEN', 403),
    new ApiError('Unavailable', 'SERVER_ERROR', 500),
    new ApiError('Network error', 'NETWORK_ERROR'),
    new ApiError('Cancelled', 'CANCELLED'),
  ])('propagates $code without mock fallback', async error => {
    get.mockRejectedValue(error);
    await expect(studentPortalService.getAttendance()).rejects.toBe(error);
    expect(get).toHaveBeenCalledTimes(1);
  });
});
