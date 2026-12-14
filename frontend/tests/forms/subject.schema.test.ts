import { describe, it, expect } from 'vitest';
import { subjectSchema, academicFormSchema } from '../../src/features/academic/schemas/academic.schema';

describe('subjectSchema', () => {
  const valid = {"code": "CS101", "name": "Computer Science", "description": "Demo", "courseId": "C1", "credits": 4};
  it('accepts valid input', () => { expect(subjectSchema.safeParse(valid).success).toBe(true); });
  it("rejects code case 1", () => { expect(subjectSchema.safeParse({ ...valid, ...{"code": ""} }).success).toBe(false); });
  it("rejects code case 2", () => { expect(subjectSchema.safeParse({ ...valid, ...{"code": "A B"} }).success).toBe(false); });
  it("rejects code case 3", () => { expect(subjectSchema.safeParse({ ...valid, ...{"code": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects name case 1", () => { expect(subjectSchema.safeParse({ ...valid, ...{"name": "A"} }).success).toBe(false); });
  it("rejects name case 2", () => { expect(subjectSchema.safeParse({ ...valid, ...{"name": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects description case 1", () => { expect(subjectSchema.safeParse({ ...valid, ...{"description": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects courseId case 1", () => { expect(subjectSchema.safeParse({ ...valid, ...{"courseId": ""} }).success).toBe(false); });
  it("rejects credits case 1", () => { expect(subjectSchema.safeParse({ ...valid, ...{"credits": 0} }).success).toBe(false); });
  it("rejects credits case 2", () => { expect(subjectSchema.safeParse({ ...valid, ...{"credits": 21} }).success).toBe(false); });
  it("rejects credits case 3", () => { expect(subjectSchema.safeParse({ ...valid, ...{"credits": 1.5} }).success).toBe(false); });
  it("rejects credits case 4", () => { expect(subjectSchema.safeParse({ ...valid, ...{"credits": "4"} }).success).toBe(false); });
  it("normalizes or accepts credits", () => { expect(subjectSchema.parse({ ...valid, ...{"credits": 1} })).toMatchObject({"credits": 1}); });
  it("normalizes or accepts credits", () => { expect(subjectSchema.parse({ ...valid, ...{"credits": 20} })).toMatchObject({"credits": 20}); });
});

describe('academicFormSchema', () => {
  const valid = {"code": "CS101", "name": "Computer Science", "description": "Demo", "parentId": "C1", "credits": 4};
  it('accepts valid input', () => { expect(academicFormSchema.safeParse(valid).success).toBe(true); });
  it("rejects parentId case 1", () => { expect(academicFormSchema.safeParse({ ...valid, ...{"parentId": ""} }).success).toBe(false); });
  it("rejects credits case 1", () => { expect(academicFormSchema.safeParse({ ...valid, ...{"credits": 0} }).success).toBe(false); });
  it("rejects credits case 2", () => { expect(academicFormSchema.safeParse({ ...valid, ...{"credits": 21} }).success).toBe(false); });
  it("rejects credits case 3", () => { expect(academicFormSchema.safeParse({ ...valid, ...{"credits": 1.5} }).success).toBe(false); });
  it("normalizes or accepts code", () => { expect(academicFormSchema.parse({ ...valid, ...{"code": " cs101 "} })).toMatchObject({"code": "CS101"}); });
});

