import { describe, it, expect } from 'vitest';
import { courseSchema } from '../../src/features/academic/schemas/academic.schema';

describe('courseSchema', () => {
  const valid = {"code": "CS101", "name": "Computer Science", "description": "Demo", "teacherId": "T1"};
  it('accepts valid input', () => { expect(courseSchema.safeParse(valid).success).toBe(true); });
  it("rejects code case 1", () => { expect(courseSchema.safeParse({ ...valid, ...{"code": ""} }).success).toBe(false); });
  it("rejects code case 2", () => { expect(courseSchema.safeParse({ ...valid, ...{"code": "A B"} }).success).toBe(false); });
  it("rejects code case 3", () => { expect(courseSchema.safeParse({ ...valid, ...{"code": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects name case 1", () => { expect(courseSchema.safeParse({ ...valid, ...{"name": "A"} }).success).toBe(false); });
  it("rejects name case 2", () => { expect(courseSchema.safeParse({ ...valid, ...{"name": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects description case 1", () => { expect(courseSchema.safeParse({ ...valid, ...{"description": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects teacherId case 1", () => { expect(courseSchema.safeParse({ ...valid, ...{"teacherId": ""} }).success).toBe(false); });
  it("rejects teacherId case 2", () => { expect(courseSchema.safeParse({ ...valid, ...{"teacherId": " "} }).success).toBe(false); });
  it("normalizes or accepts code", () => { expect(courseSchema.parse({ ...valid, ...{"code": " cs101 "} })).toMatchObject({"code": "CS101"}); });
});

