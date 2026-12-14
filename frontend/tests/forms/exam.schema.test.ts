import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { examSchema } from '../../src/features/exams/schemas/exam.schema';

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-14T06:00:00Z')); });
afterEach(() => { vi.useRealTimers(); });

describe('examSchema', () => {
  const valid = {"name": "Final Exam", "courseId": "C1", "subjectId": "SB1", "type": "FINAL", "examDate": "2026-12-15", "startTime": "10:00", "duration": 60, "totalMarks": 100, "passingMarks": 40, "description": ""};
  it('accepts valid input', () => { expect(examSchema.safeParse(valid).success).toBe(true); });
  it("rejects name case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"name": "AB"} }).success).toBe(false); });
  it("rejects name case 2", () => { expect(examSchema.safeParse({ ...valid, ...{"name": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects courseId case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"courseId": ""} }).success).toBe(false); });
  it("rejects subjectId case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"subjectId": ""} }).success).toBe(false); });
  it("rejects type case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"type": "INVALID"} }).success).toBe(false); });
  it("rejects examDate case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"examDate": "2026-12-13"} }).success).toBe(false); });
  it("rejects examDate case 2", () => { expect(examSchema.safeParse({ ...valid, ...{"examDate": "bad"} }).success).toBe(false); });
  it("rejects startTime case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"startTime": "24:00"} }).success).toBe(false); });
  it("rejects startTime case 2", () => { expect(examSchema.safeParse({ ...valid, ...{"startTime": "10:60"} }).success).toBe(false); });
  it("rejects duration case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"duration": 0} }).success).toBe(false); });
  it("rejects duration case 2", () => { expect(examSchema.safeParse({ ...valid, ...{"duration": 481} }).success).toBe(false); });
  it("rejects duration case 3", () => { expect(examSchema.safeParse({ ...valid, ...{"duration": 1.5} }).success).toBe(false); });
  it("rejects totalMarks case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"totalMarks": 0} }).success).toBe(false); });
  it("rejects totalMarks case 2", () => { expect(examSchema.safeParse({ ...valid, ...{"totalMarks": 1001} }).success).toBe(false); });
  it("rejects passingMarks case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"passingMarks": 0} }).success).toBe(false); });
  it("rejects passingMarks case 2", () => { expect(examSchema.safeParse({ ...valid, ...{"passingMarks": 101} }).success).toBe(false); });
  it("rejects passingMarks case 3", () => { expect(examSchema.safeParse({ ...valid, ...{"passingMarks": 1.5} }).success).toBe(false); });
  it("rejects description case 1", () => { expect(examSchema.safeParse({ ...valid, ...{"description": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("normalizes or accepts passingMarks", () => { expect(examSchema.parse({ ...valid, ...{"passingMarks": 100} })).toMatchObject({"passingMarks": 100}); });
  it("normalizes or accepts duration", () => { expect(examSchema.parse({ ...valid, ...{"duration": 480} })).toMatchObject({"duration": 480}); });
});

