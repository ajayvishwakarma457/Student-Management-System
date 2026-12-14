
import {
  describe,
  it,
  expect,
} from 'vitest';

import { cn } from '../../src/utils/cn';

describe('cn utility', () => {
  it('should combine multiple class names', () => {
    expect(cn('px-4', 'py-2')).toBe('px-4 py-2');
  });

  it('should resolve conflicting padding classes', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
  });

  it('should resolve conflicting text colors', () => {
    expect(
      cn('text-red-500', 'text-blue-500')
    ).toBe('text-blue-500');
  });

  it('should ignore false values', () => {
    expect(cn('block', false)).toBe('block');
  });

  it('should ignore null and undefined values', () => {
    expect(cn(null, undefined)).toBe('');
  });

  it('should support conditional class objects', () => {
    expect(
      cn({
        block: true,
        hidden: false,
      })
    ).toBe('block');
  });

  it('should support arrays of class names', () => {
    expect(
      cn(['px-4', 'py-2'])
    ).toBe('px-4 py-2');
  });

  it('should return an empty string without arguments', () => {
    expect(cn()).toBe('');
  });
});
