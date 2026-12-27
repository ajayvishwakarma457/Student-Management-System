
import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  dashboardQuerySchema,
} from '../../../src/modules/dashboard/dashboard.validation.js';

describe('Dashboard Validation', () => {
  it('should accept an empty query object', () => {
    const result =
      dashboardQuerySchema.safeParse({});

    expect(result.success).toBe(true);
  });

  it('should reject page query parameter', () => {
    const result =
      dashboardQuerySchema.safeParse({
        page: '1',
      });

    expect(result.success).toBe(false);
  });

  it('should reject limit query parameter', () => {
    const result =
      dashboardQuerySchema.safeParse({
        limit: '10',
      });

    expect(result.success).toBe(false);
  });

  it('should reject studentId query parameter', () => {
    const result =
      dashboardQuerySchema.safeParse({
        studentId: '123456',
      });

    expect(result.success).toBe(false);
  });

  it('should reject teacherId query parameter', () => {
    const result =
      dashboardQuerySchema.safeParse({
        teacherId: '123456',
      });

    expect(result.success).toBe(false);
  });

  it('should reject unsupported date filters', () => {
    const result =
      dashboardQuerySchema.safeParse({
        fromDate: '2026-01-01',
        toDate: '2026-12-31',
      });

    expect(result.success).toBe(false);
  });

  it('should reject unknown query parameters', () => {
    const result =
      dashboardQuerySchema.safeParse({
        unknown: 'test',
      });

    expect(result.success).toBe(false);
  });

  it('should reject multiple unsupported parameters', () => {
    const result =
      dashboardQuerySchema.safeParse({
        page: '1',
        limit: '10',
        search: 'student',
      });

    expect(result.success).toBe(false);
  });

  it('should reject null input', () => {
    const result =
      dashboardQuerySchema.safeParse(null);

    expect(result.success).toBe(false);
  });

  it('should reject undefined input', () => {
    const result =
      dashboardQuerySchema.safeParse(undefined);

    expect(result.success).toBe(false);
  });

  it('should reject array input', () => {
    const result =
      dashboardQuerySchema.safeParse([]);

    expect(result.success).toBe(false);
  });

  it('should reject string input', () => {
    const result =
      dashboardQuerySchema.safeParse('invalid');

    expect(result.success).toBe(false);
  });
});
