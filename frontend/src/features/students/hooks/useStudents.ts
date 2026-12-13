import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { toast } from 'sonner';
import { env } from '../../../config/env';
import { useAuthStore } from '../../../stores';
import { useDebounce } from '../../../hooks/useDebounce';
import { queryKeys } from '../../../constants/query-keys';

import { studentService } from
  '../services/student.service';

import type {
  StudentFilters,
  CreateStudentInput,
  UpdateStudentInput,
  StudentStatus,
} from '../types/student.types';

export function useStudentAccess() {
  const user = useAuthStore(
    (state) => state.user
  );

  return {
    user,
    enabled:
      env.IS_DEVELOPMENT &&
      env.ENABLE_MOCK_AUTH &&
      user?.role === 'ADMIN',
  };
}

export function useStudents(filters: StudentFilters) {
  const { user, enabled } = useStudentAccess();

  const debouncedSearch = useDebounce(filters.search, 300);
  const queryFilters = { ...filters, search: debouncedSearch };

  return useQuery({
    queryKey: [
      ...queryKeys.students.lists(),
      user?.id,
      queryFilters,
    ],
    queryFn: () =>
      studentService.getStudents(queryFilters),
    enabled,
  });
}

export function useStudent(id: string) {
  const { user, enabled } = useStudentAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.students.detail(id),
      user?.id,
    ],
    queryFn: () => studentService.getStudent(id),
    enabled: enabled && Boolean(id),
  });
}

function useStudentMutation<T, V>(
  mutationFn: (variables: V) => Promise<T>,
  message: string
) {
  const queryClient = useQueryClient();


  return useMutation({
    mutationFn,

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.students.all,
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.studentProfiles.all,
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.results.all,
        }),
      ]);


      // NEW: Step 13.17
      await queryClient.invalidateQueries({
        queryKey: queryKeys.enrollments.all,
      });


      // NEW: Step 13.18
      await queryClient.invalidateQueries({
        queryKey: queryKeys.attendance.all,
      });

      await queryClient.invalidateQueries({
  queryKey: queryKeys.teacherPortal.all,
});

await queryClient.invalidateQueries({
  queryKey: queryKeys.studentPortal.all,
});

      toast.success(message);
    },

    onError: (error) => {
      toast.error(error.message);
    },
  });
}

export function useCreateStudent() {
  return useStudentMutation(
    (input: CreateStudentInput) =>
      studentService.createStudent(input),
    'Student created successfully.'
  );
}

export function useUpdateStudent() {
  return useStudentMutation(
    ({ id, input }: {
      id: string;
      input: UpdateStudentInput;
    }) => studentService.updateStudent(id, input),
    'Student updated successfully.'
  );
}

export function useUpdateStudentStatus() {
  return useStudentMutation(
    ({ id, status }: {
      id: string;
      status: StudentStatus;
    }) => studentService.updateStatus(id, status),
    'Student status updated.'
  );
}

export function useDeleteStudent() {
  return useStudentMutation(
    (id: string) => studentService.deleteStudent(id),
    'Student deleted successfully.'
  );
}