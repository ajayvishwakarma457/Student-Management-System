import { describe, it, expect } from 'vitest';
import { studentSchema } from '../../src/features/students/schemas/student.schema';

describe('studentSchema', () => {
  const valid = {"firstName": "Rahul", "lastName": "Sharma", "email": "demo@example.com", "rollNumber": "ST-001"};
  it('accepts valid input', () => { expect(studentSchema.safeParse(valid).success).toBe(true); });
  it("rejects firstName case 1", () => { expect(studentSchema.safeParse({ ...valid, ...{"firstName": "A"} }).success).toBe(false); });
  it("rejects firstName case 2", () => { expect(studentSchema.safeParse({ ...valid, ...{"firstName": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects lastName case 1", () => { expect(studentSchema.safeParse({ ...valid, ...{"lastName": ""} }).success).toBe(false); });
  it("rejects lastName case 2", () => { expect(studentSchema.safeParse({ ...valid, ...{"lastName": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects email case 1", () => { expect(studentSchema.safeParse({ ...valid, ...{"email": "bad"} }).success).toBe(false); });
  it("rejects rollNumber case 1", () => { expect(studentSchema.safeParse({ ...valid, ...{"rollNumber": ""} }).success).toBe(false); });
  it("rejects rollNumber case 2", () => { expect(studentSchema.safeParse({ ...valid, ...{"rollNumber": "A B"} }).success).toBe(false); });
  it("rejects rollNumber case 3", () => { expect(studentSchema.safeParse({ ...valid, ...{"rollNumber": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("normalizes or accepts rollNumber", () => { expect(studentSchema.parse({ ...valid, ...{"rollNumber": " st-001 "} })).toMatchObject({"rollNumber": "ST-001"}); });
  it("normalizes or accepts email", () => { expect(studentSchema.parse({ ...valid, ...{"email": " DEMO@example.com "} })).toMatchObject({"email": "demo@example.com"}); });
});

