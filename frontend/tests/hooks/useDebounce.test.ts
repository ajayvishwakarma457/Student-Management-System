
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import {
  renderHook,
  act,
  cleanup,
} from '@testing-library/react';

import { useDebounce } from
  '../../src/hooks/useDebounce';

describe('useDebounce hook', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('should return the initial value immediately', () => {
    const { result } = renderHook(() =>
      useDebounce('Rahul', 300)
    );

    expect(result.current).toBe('Rahul');
  });

  it('should retain the previous value after input changes', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      {
        initialProps: {
          value: 'Rahul',
        },
      }
    );

    rerender({ value: 'Priya' });

    expect(result.current).toBe('Rahul');
  });

  it('should not update before the delay completes', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      {
        initialProps: {
          value: '',
        },
      }
    );

    rerender({ value: 'Rahul' });

    act(() => {
      vi.advanceTimersByTime(299);
    });

    expect(result.current).toBe('');
  });

  it('should update after the delay completes', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      {
        initialProps: {
          value: '',
        },
      }
    );

    rerender({ value: 'Rahul' });

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current).toBe('Rahul');
  });

  it('should debounce rapid value changes', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      {
        initialProps: {
          value: '',
        },
      }
    );

    rerender({ value: 'R' });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    rerender({ value: 'Ra' });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    rerender({ value: 'Rahul' });

    act(() => {
      vi.advanceTimersByTime(299);
    });

    expect(result.current).toBe('');

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(result.current).toBe('Rahul');
  });

  it('should support a custom delay', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 500),
      {
        initialProps: {
          value: '',
        },
      }
    );

    rerender({ value: 'Priya' });

    act(() => {
      vi.advanceTimersByTime(499);
    });

    expect(result.current).toBe('');

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(result.current).toBe('Priya');
  });

  it('should use the default 300ms delay', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value),
      {
        initialProps: {
          value: '',
        },
      }
    );

    rerender({ value: 'Rahul' });

    act(() => {
      vi.advanceTimersByTime(299);
    });

    expect(result.current).toBe('');

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(result.current).toBe('Rahul');
  });

  it('should support clearing the search value', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      {
        initialProps: {
          value: 'Rahul',
        },
      }
    );

    rerender({ value: '' });

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current).toBe('');
  });

  it('should support numeric values', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      {
        initialProps: {
          value: 10,
        },
      }
    );

    rerender({ value: 25 });

    expect(result.current).toBe(10);

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current).toBe(25);
  });

  it('should clean up timers on unmount', () => {
    const { rerender, unmount } = renderHook(
      ({ value }) => useDebounce(value, 300),
      {
        initialProps: {
          value: '',
        },
      }
    );

    rerender({ value: 'Rahul' });

    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('should reschedule when the delay changes', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) =>
        useDebounce(value, delay),
      {
        initialProps: {
          value: '',
          delay: 300,
        },
      }
    );

    rerender({
      value: 'Rahul',
      delay: 300,
    });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    rerender({
      value: 'Rahul',
      delay: 500,
    });

    act(() => {
      vi.advanceTimersByTime(499);
    });

    expect(result.current).toBe('');

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(result.current).toBe('Rahul');
  });

  it('should remain stable when the value does not change', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      {
        initialProps: {
          value: 'Rahul',
        },
      }
    );

    rerender({ value: 'Rahul' });

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current).toBe('Rahul');
  });
});
