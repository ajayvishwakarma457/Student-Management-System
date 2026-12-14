import { describe, it, expect } from 'vitest';
import { userSchema } from '../../src/features/users/schemas/user.schema';

describe('userSchema', () => {
  const valid = {"name": "Demo User", "email": "demo@example.com", "role": "ADMIN"};
  it('accepts valid input', () => { expect(userSchema.safeParse(valid).success).toBe(true); });
  it("rejects name case 1", () => { expect(userSchema.safeParse({ ...valid, ...{"name": ""} }).success).toBe(false); });
  it("rejects name case 2", () => { expect(userSchema.safeParse({ ...valid, ...{"name": "A"} }).success).toBe(false); });
  it("rejects name case 3", () => { expect(userSchema.safeParse({ ...valid, ...{"name": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects email case 1", () => { expect(userSchema.safeParse({ ...valid, ...{"email": "bad"} }).success).toBe(false); });
  it("rejects email case 2", () => { expect(userSchema.safeParse({ ...valid, ...{"email": ""} }).success).toBe(false); });
  it("rejects role case 1", () => { expect(userSchema.safeParse({ ...valid, ...{"role": "OWNER"} }).success).toBe(false); });
  it("rejects role case 2", () => { expect(userSchema.safeParse({ ...valid, ...{"role": ""} }).success).toBe(false); });
  it("normalizes or accepts name", () => { expect(userSchema.parse({ ...valid, ...{"name": " Demo User "} })).toMatchObject({"name": "Demo User"}); });
  it("normalizes or accepts email", () => { expect(userSchema.parse({ ...valid, ...{"email": "DEMO@example.com"} })).toMatchObject({"email": "demo@example.com"}); });
  it("normalizes or accepts role", () => { expect(userSchema.parse({ ...valid, ...{"role": "TEACHER"} })).toMatchObject({"role": "TEACHER"}); });
  it("normalizes or accepts role", () => { expect(userSchema.parse({ ...valid, ...{"role": "STUDENT"} })).toMatchObject({"role": "STUDENT"}); });
});

