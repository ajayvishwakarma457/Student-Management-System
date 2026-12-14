import { describe, it, expect } from 'vitest';
import { loginSchema } from '../../src/features/auth/schemas/login.schema';

describe('loginSchema', () => {
  const valid = {"email": "admin@example.com", "password": "Demo@123"};
  it('accepts valid input', () => { expect(loginSchema.safeParse(valid).success).toBe(true); });
  it("rejects email case 1", () => { expect(loginSchema.safeParse({ ...valid, ...{"email": ""} }).success).toBe(false); });
  it("rejects email case 2", () => { expect(loginSchema.safeParse({ ...valid, ...{"email": "bad"} }).success).toBe(false); });
  it("rejects email case 3", () => { expect(loginSchema.safeParse({ ...valid, ...{"email": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@example.com"} }).success).toBe(false); });
  it("rejects email case 4", () => { expect(loginSchema.safeParse({ ...valid, ...{"email": null} }).success).toBe(false); });
  it("rejects password case 1", () => { expect(loginSchema.safeParse({ ...valid, ...{"password": ""} }).success).toBe(false); });
  it("rejects password case 2", () => { expect(loginSchema.safeParse({ ...valid, ...{"password": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("rejects password case 3", () => { expect(loginSchema.safeParse({ ...valid, ...{"password": null} }).success).toBe(false); });
  it("normalizes or accepts email", () => { expect(loginSchema.parse({ ...valid, ...{"email": " admin@example.com "} })).toMatchObject({"email": "admin@example.com"}); });
  it("normalizes or accepts password", () => { expect(loginSchema.parse({ ...valid, ...{"password": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} })).toMatchObject({"password": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}); });
  it("normalizes or accepts password", () => { expect(loginSchema.parse({ ...valid, ...{"password": " "} })).toMatchObject({"password": " "}); });
});

