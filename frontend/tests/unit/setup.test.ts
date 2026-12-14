
import {
  describe,
  it,
  expect,
} from 'vitest';

describe('Frontend Testing Setup', () => {
  it('should execute Vitest tests', () => {
    expect(2 + 2).toBe(4);
  });

  it('should support the DOM environment', () => {
    const element = document.createElement('div');

    element.textContent = 'Student Management System';

    expect(element).toHaveTextContent(
      'Student Management System'
    );
  });
});
