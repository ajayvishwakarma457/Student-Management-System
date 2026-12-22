
import type { ReactNode } from 'react';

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
  waitFor,
  act,
  cleanup,
} from '@testing-library/react';

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useMutation,
} from '@tanstack/react-query';

interface Student {
  id: string;
  name: string;
}

const students: Student[] = [
  {
    id: 'ST001',
    name: 'Rahul Sharma',
  },
  {
    id: 'ST002',
    name: 'Priya Patel',
  },
];

const STUDENTS_KEY = ['students', 'list'] as const;

let queryClient: QueryClient;

function Wrapper({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}

describe('TanStack Query hooks', () => {
  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          staleTime: 60_000,
          notifyOnChangeProps: 'all',
          gcTime: Infinity,
          refetchOnWindowFocus: false,
          refetchOnReconnect: false,
        },
        mutations: {
          retry: false,
        },
      },
    });
  });

  afterEach(async () => {
    cleanup();

    await queryClient.cancelQueries();

    queryClient.clear();

    vi.clearAllMocks();
  });

  // 1. Loading state

  it('should expose the initial loading state', async () => {
    let resolveQuery!: (data: Student[]) => void;

    const fetchStudents = vi.fn(
      () =>
        new Promise<Student[]>((resolve) => {
          resolveQuery = resolve;
        })
    );

    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
        }),
      { wrapper: Wrapper }
    );

    expect(result.current.isPending).toBe(true);

    expect(result.current.isFetching).toBe(true);

    await act(async () => {
      resolveQuery(students);
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
  });

  // 2. Successful data fetching

  it('should fetch student records successfully', async () => {
    const fetchStudents = vi.fn()
      .mockResolvedValue(students);

    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
        }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(students);

    expect(fetchStudents).toHaveBeenCalledTimes(1);
  });

  // 3. API failure

  it('should expose an error when fetching fails', async () => {
    const fetchStudents = vi.fn()
      .mockRejectedValue(
        new Error('Failed to fetch students')
      );

    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
        }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe(
      'Failed to fetch students'
    );

    expect(fetchStudents).toHaveBeenCalledTimes(1);
  });

  // 4. Disabled query

  it('should not fetch when the query is disabled', () => {
    const fetchStudents = vi.fn()
      .mockResolvedValue(students);

    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
          enabled: false,
        }),
      { wrapper: Wrapper }
    );

    expect(fetchStudents).not.toHaveBeenCalled();

    expect(result.current.fetchStatus).toBe('idle');
  });

  // 5. Query caching

  it('should reuse fresh cached data', async () => {
    const fetchStudents = vi.fn()
      .mockResolvedValue(students);

    const first = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
        }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(first.result.current.isSuccess).toBe(true);
    });

    first.unmount();

    const second = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
        }),
      { wrapper: Wrapper }
    );

    expect(second.result.current.data).toEqual(students);

    expect(second.result.current.isFetching).toBe(false);

    expect(fetchStudents).toHaveBeenCalledTimes(1);
  });

  // 6. Manual refetch

  it('should refetch updated student records', async () => {
    const updatedStudents = [
      ...students,
      {
        id: 'ST003',
        name: 'Amit Verma',
      },
    ];

    const fetchStudents = vi.fn()
      .mockResolvedValueOnce(students)
      .mockResolvedValueOnce(updatedStudents);

    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
        }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
      expect(result.current.data).toEqual(students);
    });

    await act(async () => {
      await result.current.refetch();
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(
        updatedStudents
      );
    });

    expect(queryClient.getQueryData(STUDENTS_KEY)).toEqual(updatedStudents);

    expect(fetchStudents).toHaveBeenCalledTimes(2);
  });

  // 7. Query invalidation

  it('should refetch an invalidated active query', async () => {
    const fetchStudents = vi.fn()
      .mockResolvedValue(students);

    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
        }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: STUDENTS_KEY,
      });
    });

    expect(fetchStudents).toHaveBeenCalledTimes(2);
  });

  // 8. Successful mutation

  it('should create a student successfully', async () => {
    const newStudent: Student = {
      id: 'ST003',
      name: 'Amit Verma',
    };

    const createStudent = vi.fn(
      async (student: Student) => student
    );

    const { result } = renderHook(
      () =>
        useMutation({
          mutationFn: createStudent,
        }),
      { wrapper: Wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync(newStudent);
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(newStudent);

    expect(createStudent.mock.calls[0]?.[0]).toEqual(
      newStudent
    );
  });

  // 9. Failed mutation

  it('should expose mutation errors', async () => {
    const createStudent = vi.fn(
      async (_student: Student): Promise<Student> => {
        void _student;
        throw new Error('Student already exists');
      }
    );

    const { result } = renderHook(
      () =>
        useMutation({
          mutationFn: createStudent,
        }),
      { wrapper: Wrapper }
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync(students[0])
      ).rejects.toThrow('Student already exists');
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe(
      'Student already exists'
    );

    expect(createStudent).toHaveBeenCalledTimes(1);
  });

  // 10. Mutation cache invalidation

  it('should refresh student records after a successful mutation', async () => {
    const newStudent: Student = {
      id: 'ST003',
      name: 'Amit Verma',
    };

    const updatedStudents = [
      ...students,
      newStudent,
    ];

    const fetchStudents = vi.fn()
      .mockResolvedValueOnce(students)
      .mockResolvedValueOnce(updatedStudents);

    const createStudent = vi.fn(
      async (student: Student) => student
    );

    const query = renderHook(
      () =>
        useQuery({
          queryKey: STUDENTS_KEY,
          queryFn: fetchStudents,
        }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(query.result.current.isSuccess).toBe(true);
      expect(query.result.current.data).toEqual(students);
    });

    const mutation = renderHook(
      () =>
        useMutation({
          mutationFn: createStudent,
          onSuccess: () =>
            queryClient.invalidateQueries({
              queryKey: STUDENTS_KEY,
            }),
        }),
      { wrapper: Wrapper }
    );

    await act(async () => {
      await mutation.result.current.mutateAsync(
        newStudent
      );
    });

    await waitFor(() => {
      expect(query.result.current.data).toEqual(
        updatedStudents
      );
    });

    expect(queryClient.getQueryData(STUDENTS_KEY)).toEqual(updatedStudents);

    expect(fetchStudents).toHaveBeenCalledTimes(2);
  });

  // 11. Query key isolation

  it('should isolate cached data by query key', () => {
    const adminKey = [
      'students',
      'list',
      'admin',
    ];

    const teacherKey = [
      'students',
      'list',
      'teacher',
    ];

    queryClient.setQueryData(
      adminKey,
      students
    );

    queryClient.setQueryData(
      teacherKey,
      [students[0]]
    );

    expect(
      queryClient.getQueryData(adminKey)
    ).toEqual(students);

    expect(
      queryClient.getQueryData(teacherKey)
    ).toEqual([students[0]]);
  });

  // 12. Cache cleanup

  it('should clear cached query data', () => {
    queryClient.setQueryData(
      STUDENTS_KEY,
      students
    );

    expect(
      queryClient.getQueryData(STUDENTS_KEY)
    ).toEqual(students);

    queryClient.clear();

    expect(
      queryClient.getQueryData(STUDENTS_KEY)
    ).toBeUndefined();

    expect(
      queryClient.getQueryCache().getAll()
    ).toHaveLength(0);
  });
});
