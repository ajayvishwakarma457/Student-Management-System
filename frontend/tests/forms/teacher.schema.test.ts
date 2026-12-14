import { describe, it, expect } from 'vitest';
import { teacherSchema } from '../../src/features/teachers/schemas/teacher.schema';

describe('teacherSchema', () => {
  const valid = {"employeeCode": "EMP-001", "firstName": "Demo", "lastName": "Teacher", "email": "demo@example.com", "phone": "+919876543210", "qualification": "MSc", "specialization": "Math"};
  it('accepts valid input', () => { expect(teacherSchema.safeParse(valid).success).toBe(true); });
  it("rejects employeeCode case 1", () => { expect(teacherSchema.safeParse({ ...valid, ...{"employeeCode": ""} }).success).toBe(false); });
  it("rejects employeeCode case 2", () => { expect(teacherSchema.safeParse({ ...valid, ...{"employeeCode": "A B"} }).success).toBe(false); });
  it("rejects employeeCode case 3", () => { expect(teacherSchema.safeParse({ ...valid, ...{"employeeCode": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects firstName case 1", () => { expect(teacherSchema.safeParse({ ...valid, ...{"firstName": "A"} }).success).toBe(false); });
  it("rejects firstName case 2", () => { expect(teacherSchema.safeParse({ ...valid, ...{"firstName": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects lastName case 1", () => { expect(teacherSchema.safeParse({ ...valid, ...{"lastName": ""} }).success).toBe(false); });
  it("rejects email case 1", () => { expect(teacherSchema.safeParse({ ...valid, ...{"email": "bad"} }).success).toBe(false); });
  it("rejects phone case 1", () => { expect(teacherSchema.safeParse({ ...valid, ...{"phone": "123"} }).success).toBe(false); });
  it("rejects qualification case 1", () => { expect(teacherSchema.safeParse({ ...valid, ...{"qualification": "A"} }).success).toBe(false); });
  it("rejects qualification case 2", () => { expect(teacherSchema.safeParse({ ...valid, ...{"qualification": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects specialization case 1", () => { expect(teacherSchema.safeParse({ ...valid, ...{"specialization": "A"} }).success).toBe(false); });
  it("rejects specialization case 2", () => { expect(teacherSchema.safeParse({ ...valid, ...{"specialization": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("normalizes or accepts employeeCode", () => { expect(teacherSchema.parse({ ...valid, ...{"employeeCode": " emp-001 "} })).toMatchObject({"employeeCode": "EMP-001"}); });
  it("normalizes or accepts email", () => { expect(teacherSchema.parse({ ...valid, ...{"email": " DEMO@example.com "} })).toMatchObject({"email": "demo@example.com"}); });
});

