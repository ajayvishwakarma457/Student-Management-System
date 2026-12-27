import { describe, it, expect } from 'vitest';

import {
  teacherDashboardQuerySchema,
} from '../../../src/modules/teacher-portal/teacher-portal.validation.js';

describe('Teacher Dashboard Validation', () => {
  it('should accept an empty query', () => {
    const result =
      teacherDashboardQuerySchema.safeParse({});

    expect(result.success).toBe(true);
  });

  it('should reject unknown query parameters', () => {
    const result =
      teacherDashboardQuerySchema.safeParse({
        invalid: 'true',
      });

    expect(result.success).toBe(false);
  });

  it('should reject teacherId parameter', () => {
    const result =
      teacherDashboardQuerySchema.safeParse({
        teacherId: '6b19505d234623bd02ba2738',
      });

    expect(result.success).toBe(false);
  });

  it('should reject userId parameter', () => {
    const result =
      teacherDashboardQuerySchema.safeParse({
        userId: '6b19505d234623bd02ba2738',
      });

    expect(result.success).toBe(false);
  });

  it('should reject courseId parameter', () => {
    const result =
      teacherDashboardQuerySchema.safeParse({
        courseId: '6b19417ffbfebecb9c303897',
      });

    expect(result.success).toBe(false);
  });

  it('should reject page parameter', () => {
    const result =
      teacherDashboardQuerySchema.safeParse({
        page: '1',
      });

    expect(result.success).toBe(false);
  });

  it('should reject limit parameter', () => {
    const result =
      teacherDashboardQuerySchema.safeParse({
        limit: '10',
      });

    expect(result.success).toBe(false);
  });

  it('should reject multiple unknown parameters', () => {
    const result =
      teacherDashboardQuerySchema.safeParse({
        page: '1',
        limit: '10',
        search: 'Node.js',
      });

    expect(result.success).toBe(false);
  });

  it('should reject null input', () => {
    const result =
      teacherDashboardQuerySchema.safeParse(null);

    expect(result.success).toBe(false);
  });

  it('should reject array input', () => {
    const result =
      teacherDashboardQuerySchema.safeParse([]);

    expect(result.success).toBe(false);
  });
});