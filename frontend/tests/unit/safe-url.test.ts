
import {
  describe,
  it,
  expect,
} from 'vitest';

import { getSafeExternalUrl } from
  '../../src/utils/safe-url';

describe('getSafeExternalUrl', () => {
  it('should allow valid HTTPS URLs', () => {
    expect(
      getSafeExternalUrl('https://example.com')
    ).toBe('https://example.com/');
  });

  it('should allow HTTPS URLs with paths', () => {
    expect(
      getSafeExternalUrl('https://example.com/profile')
    ).toBe('https://example.com/profile');
  });

  it('should trim surrounding whitespace', () => {
    expect(
      getSafeExternalUrl('  https://example.com  ')
    ).toBe('https://example.com/');
  });

  it('should reject HTTP URLs', () => {
    expect(
      getSafeExternalUrl('http://example.com')
    ).toBeNull();
  });

  it('should reject javascript URLs', () => {
    expect(
      getSafeExternalUrl('javascript:alert(1)')
    ).toBeNull();
  });

  it('should reject data URLs', () => {
    expect(
      getSafeExternalUrl('data:text/html,Hello')
    ).toBeNull();
  });

  it('should reject FTP URLs', () => {
    expect(
      getSafeExternalUrl('ftp://example.com')
    ).toBeNull();
  });

  it('should reject URLs containing credentials', () => {
    expect(
      getSafeExternalUrl(
        'https://admin:password@example.com'
      )
    ).toBeNull();
  });

  it('should reject relative URLs', () => {
    expect(
      getSafeExternalUrl('/admin/dashboard')
    ).toBeNull();
  });

  it('should reject invalid URLs', () => {
    expect(
      getSafeExternalUrl('invalid-url')
    ).toBeNull();
  });

  it('should reject empty strings', () => {
    expect(getSafeExternalUrl('')).toBeNull();
  });

  it('should reject whitespace-only strings', () => {
    expect(getSafeExternalUrl('   ')).toBeNull();
  });

  it('should reject null values', () => {
    expect(getSafeExternalUrl(null)).toBeNull();
  });

  it('should reject undefined values', () => {
    expect(getSafeExternalUrl(undefined)).toBeNull();
  });
});
