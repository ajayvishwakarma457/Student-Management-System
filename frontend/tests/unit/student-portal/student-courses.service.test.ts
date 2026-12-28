import { beforeEach, describe, expect, it, vi } from 'vitest';
import { studentPortalService } from '../../../src/features/student-portal/services/student-portal.service';
import { ApiError } from '../../../src/utils/api-error';
import { coursesData, coursesResponse } from '../../fixtures/student-courses';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../../src/services/api.service', () => ({ apiService: { get } }));
vi.mock('../../../src/config/env', () => ({ env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: false } }));
vi.mock('../../../src/stores', () => ({ useAuthStore: { getState: () => { throw new Error('Live courses should not read mock identity'); } } }));

describe('Student courses API service', () => {
  beforeEach(() => { get.mockReset(); get.mockResolvedValue(coursesResponse()); });
  it('calls the correct endpoint once with default params and unwraps data', async () => {
    expect(await studentPortalService.getCourses()).toEqual(coursesData());
    expect(get).toHaveBeenCalledExactlyOnceWith('/student/courses', { params: {}, signal: undefined });
  });
  it('forwards all supported parameters and abort signal', async () => {
    const params = { page: 2, limit: 5, search: 'node', status: 'ACTIVE', sortBy: 'name', sortOrder: 'asc' } as const;
    const signal = new AbortController().signal;
    await studentPortalService.getCourses(params, signal);
    expect(get).toHaveBeenCalledExactlyOnceWith('/student/courses', { params, signal });
  });
  it('preserves empty course data and zero pages', async () => {
    get.mockResolvedValue(coursesResponse(coursesData([])));
    expect(await studentPortalService.getCourses()).toEqual(coursesData([]));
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
    await expect(studentPortalService.getCourses()).rejects.toBe(error);
    expect(get).toHaveBeenCalledTimes(1);
  });
});
