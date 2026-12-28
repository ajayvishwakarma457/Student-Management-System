import { beforeEach, describe, expect, it, vi } from 'vitest';
import { studentPortalService } from '../../../src/features/student-portal/services/student-portal.service';
import { ApiError } from '../../../src/utils/api-error';
import { examsData, examsResponse } from '../../fixtures/student-exams';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../../src/services/api.service', () => ({ apiService: { get } }));
vi.mock('../../../src/config/env', () => ({ env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: false } }));
vi.mock('../../../src/stores', () => ({ useAuthStore: { getState: () => { throw new Error('Live exams should not read mock identity'); } } }));

describe('Student exams API service', () => {
  beforeEach(() => { get.mockReset(); get.mockResolvedValue(examsResponse()); });
  it('calls the correct endpoint once with default params and unwraps data', async () => {
    expect(await studentPortalService.getExams()).toEqual(examsData());
    expect(get).toHaveBeenCalledExactlyOnceWith('/student/exams', { params: {}, signal: undefined });
  });
  it('forwards all supported parameters and abort signal', async () => {
    const params = { page: 2, limit: 5, subjectId: '6b1943b9035bfcb139d752ba', search: 'Final', fromDate: '2026-12-01T00:00:00.000+05:30', toDate: '2026-12-31T23:59:59.999+05:30', sortBy: 'examDate', sortOrder: 'asc' } as const;
    const signal = new AbortController().signal;
    await studentPortalService.getExams(params, signal);
    expect(get).toHaveBeenCalledExactlyOnceWith('/student/exams', { params, signal });
  });
  it('preserves empty exam data and zero pages', async () => {
    get.mockResolvedValue(examsResponse(examsData([])));
    expect(await studentPortalService.getExams()).toEqual(examsData([]));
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
    await expect(studentPortalService.getExams()).rejects.toBe(error);
    expect(get).toHaveBeenCalledTimes(1);
  });
});
