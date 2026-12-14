import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { enrollmentSchema, updateEnrollmentSchema } from '../../src/features/enrollments/schemas/enrollment.schema';

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-14T06:00:00Z')); });
afterEach(() => { vi.useRealTimers(); });

describe('enrollmentSchema', () => {
  const valid = {"studentId": "S1", "courseId": "C1", "enrollmentDate": "2026-12-14", "notes": ""};
  it('accepts valid input', () => { expect(enrollmentSchema.safeParse(valid).success).toBe(true); });
  it("rejects studentId case 1", () => { expect(enrollmentSchema.safeParse({ ...valid, ...{"studentId": ""} }).success).toBe(false); });
  it("rejects studentId case 2", () => { expect(enrollmentSchema.safeParse({ ...valid, ...{"studentId": " "} }).success).toBe(false); });
  it("rejects courseId case 1", () => { expect(enrollmentSchema.safeParse({ ...valid, ...{"courseId": ""} }).success).toBe(false); });
  it("rejects enrollmentDate case 1", () => { expect(enrollmentSchema.safeParse({ ...valid, ...{"enrollmentDate": "2026-12-15"} }).success).toBe(false); });
  it("rejects enrollmentDate case 2", () => { expect(enrollmentSchema.safeParse({ ...valid, ...{"enrollmentDate": "bad"} }).success).toBe(false); });
  it("rejects notes case 1", () => { expect(enrollmentSchema.safeParse({ ...valid, ...{"notes": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("normalizes or accepts notes", () => { expect(enrollmentSchema.parse({ ...valid, ...{"notes": " demo "} })).toMatchObject({"notes": "demo"}); });
});

describe('updateEnrollmentSchema', () => {
  const valid = {"enrollmentDate": "2026-12-14", "notes": ""};
  it('accepts valid input', () => { expect(updateEnrollmentSchema.safeParse(valid).success).toBe(true); });
  it("rejects enrollmentDate case 1", () => { expect(updateEnrollmentSchema.safeParse({ ...valid, ...{"enrollmentDate": "2026-12-15"} }).success).toBe(false); });
  it("rejects notes case 1", () => { expect(updateEnrollmentSchema.safeParse({ ...valid, ...{"notes": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
});

