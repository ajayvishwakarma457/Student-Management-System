import { describe, expect, it } from 'vitest';
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from '../../src/features/auth/schemas/change-password.schema';

const valid: ChangePasswordFormValues = {
  currentPassword: 'old-password',
  newPassword: 'new-password-123',
  confirmPassword: 'new-password-123',
};

const withNew = (newPassword: string): ChangePasswordFormValues => ({
  ...valid,
  newPassword,
  confirmPassword: newPassword,
});

function expectFieldError(input: unknown, field: string, message?: string) {
  const parsed = changePasswordSchema.safeParse(input);

  expect(parsed.success).toBe(false);
  if (parsed.success) throw new Error('Expected invalid input.');

  const issues = parsed.error.issues.filter((issue) => issue.path[0] === field);
  expect(issues.length).toBeGreaterThan(0);

  if (message) {
    expect(issues.some((issue) => issue.message === message)).toBe(true);
  }
}

describe('changePasswordSchema', () => {
  it('accepts valid form values', () => {
    expect(changePasswordSchema.parse(valid)).toEqual(valid);
  });

  it('accepts a one-character legacy current password', () => {
    expect(changePasswordSchema.safeParse({ ...valid, currentPassword: 'x' }).success).toBe(true);
  });

  it('rejects empty current password', () => {
    expectFieldError({ ...valid, currentPassword: '' }, 'currentPassword', 'Current password is required.');
  });

  it('rejects current password exceeding 72 characters', () => {
    expectFieldError({ ...valid, currentPassword: 'a'.repeat(73) }, 'currentPassword');
  });

  it('accepts current password at 72 ASCII characters', () => {
    expect(changePasswordSchema.safeParse({ ...valid, currentPassword: 'a'.repeat(72) }).success).toBe(true);
  });

  it('accepts current password at exactly 72 UTF-8 bytes', () => {
    expect(changePasswordSchema.safeParse({ ...valid, currentPassword: 'é'.repeat(36) }).success).toBe(true);
  });

  it('rejects current password exceeding 72 UTF-8 bytes', () => {
    expectFieldError({ ...valid, currentPassword: 'é'.repeat(37) }, 'currentPassword', 'Current password must not exceed 72 UTF-8 bytes.');
  });

  it.each(['', 'a'.repeat(11)])('rejects a new password shorter than 12 characters', (password) => {
    expectFieldError(withNew(password), 'newPassword', 'New password must be at least 12 characters.');
  });

  it.each([12, 72])('accepts a new ASCII password of %i characters', (length) => {
    expect(changePasswordSchema.safeParse(withNew('a'.repeat(length))).success).toBe(true);
  });

  it('rejects a new password exceeding 72 characters', () => {
    expectFieldError(withNew('a'.repeat(73)), 'newPassword');
  });

  it.each(['é'.repeat(36), '🔑'.repeat(18)])('accepts multibyte passwords at exactly 72 UTF-8 bytes', (password) => {
    expect(changePasswordSchema.safeParse(withNew(password)).success).toBe(true);
  });

  it.each(['é'.repeat(37), '🔑'.repeat(19)])('rejects multibyte passwords beyond 72 UTF-8 bytes', (password) => {
    expectFieldError(withNew(password), 'newPassword', 'New password must not exceed 72 UTF-8 bytes.');
  });

  it('rejects an unchanged password', () => {
    expectFieldError(withNew(valid.currentPassword), 'newPassword', 'New password must differ from current password.');
  });

  it('requires confirmation', () => {
    expectFieldError({ ...valid, confirmPassword: '' }, 'confirmPassword', 'Confirm your new password.');
  });

  it('rejects mismatching confirmation', () => {
    expectFieldError({ ...valid, confirmPassword: 'different-password' }, 'confirmPassword', 'Passwords do not match.');
  });

  it('does not trim or normalize credentials', () => {
    const input = {
      currentPassword: ' old-password ',
      newPassword: ' new-password-123 ',
      confirmPassword: ' new-password-123 ',
    };
    expect(changePasswordSchema.parse(input)).toEqual(input);
  });

  it('treats confirmation differences in whitespace as a mismatch', () => {
    expectFieldError({ ...valid, confirmPassword: valid.newPassword + ' ' }, 'confirmPassword', 'Passwords do not match.');
  });

  it('rejects an unexpected field', () => {
    expect(changePasswordSchema.safeParse({ ...valid, role: 'ADMIN' }).success).toBe(false);
  });

  it.each(['currentPassword', 'newPassword', 'confirmPassword'] as const)('rejects a missing or non-string %s', (field) => {
    expectFieldError({ ...valid, [field]: undefined }, field);
    expectFieldError({ ...valid, [field]: null }, field);
    expectFieldError({ ...valid, [field]: 123 }, field);
  });
});
