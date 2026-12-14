import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { studentProfileSchema } from '../../src/features/student-profiles/schemas/student-profile.schema';

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-14T06:00:00Z')); });
afterEach(() => { vi.useRealTimers(); });

describe('studentProfileSchema', () => {
  const valid = {"dateOfBirth": "2005-01-01", "gender": "MALE", "phone": "+919876543210", "address": "Demo address", "guardianName": "Demo Guardian", "guardianPhone": "+919876543211"};
  it('accepts valid input', () => { expect(studentProfileSchema.safeParse(valid).success).toBe(true); });
  it("rejects dateOfBirth case 1", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"dateOfBirth": "2026-12-15"} }).success).toBe(false); });
  it("rejects dateOfBirth case 2", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"dateOfBirth": "2005-02-30"} }).success).toBe(false); });
  it("rejects gender case 1", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"gender": "INVALID"} }).success).toBe(false); });
  it("rejects phone case 1", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"phone": "123"} }).success).toBe(false); });
  it("rejects phone case 2", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"phone": "0123456789"} }).success).toBe(false); });
  it("rejects guardianPhone case 1", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"guardianPhone": "abc"} }).success).toBe(false); });
  it("rejects address case 1", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"address": "abc"} }).success).toBe(false); });
  it("rejects address case 2", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"address": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects guardianName case 1", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"guardianName": "A"} }).success).toBe(false); });
  it("rejects guardianName case 2", () => { expect(studentProfileSchema.safeParse({ ...valid, ...{"guardianName": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("normalizes or accepts dateOfBirth", () => { expect(studentProfileSchema.parse({ ...valid, ...{"dateOfBirth": "2026-12-14"} })).toMatchObject({"dateOfBirth": "2026-12-14"}); });
  it("normalizes or accepts gender", () => { expect(studentProfileSchema.parse({ ...valid, ...{"gender": "UNDISCLOSED"} })).toMatchObject({"gender": "UNDISCLOSED"}); });
});

