import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { toast } from 'sonner';

import { env } from '../../../config/env';

import { useAuthStore } from '../../../stores';
import { useDebounce } from '../../../hooks/useDebounce';

import { queryKeys } from
  '../../../constants/query-keys';

import { teacherService } from
  '../services/teacher.service';

import type {
  TeacherFilters,
  CreateTeacherInput,
  UpdateTeacherInput,
  TeacherStatus,
} from '../types/teacher.types';

function useTeacherAccess() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  return {
    user,

    enabled:
      env.IS_DEVELOPMENT &&
      env.ENABLE_MOCK_AUTH &&
      status === 'authenticated' &&
      user?.role === 'ADMIN',
  };
}

export function useTeachers(
  filters: TeacherFilters
) {
  const { user, enabled } = useTeacherAccess();

  const debouncedSearch = useDebounce(filters.search, 300);
  const queryFilters = { ...filters, search: debouncedSearch };

  return useQuery({
    queryKey: [
      ...queryKeys.teachers.lists(),
      user?.id,
      queryFilters,
    ],

    queryFn: () =>
      teacherService.getTeachers(queryFilters),

    enabled,
  });
}

export function useTeacher(id: string) {
  const { user, enabled } = useTeacherAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.teachers.detail(id),
      user?.id,
    ],

    queryFn: () =>
      teacherService.getTeacher(id),

    enabled: enabled && Boolean(id),
  });
}

export function useActiveTeachers() {
  const { user, enabled } = useTeacherAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.teachers.all,
      'active',
      user?.id,
    ],

    queryFn: () =>
      teacherService.getActiveTeachers(),

    enabled,
  });
}

function useTeacherMutation<T, V>(
  mutationFn: (variables: V) => Promise<T>,
  message: string
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.teachers.all,
      });

      await queryClient.invalidateQueries({
  queryKey: queryKeys.teacherPortal.all,
});

      toast.success(message);
    },

    onError: (error) => {
      toast.error(error.message);
    },
  });
}

export function useCreateTeacher() {
  return useTeacherMutation(
    (input: CreateTeacherInput) =>
      teacherService.createTeacher(input),

    'Teacher created successfully.'
  );
}

export function useUpdateTeacher() {
  return useTeacherMutation(
    ({ id, input }: {
      id: string;
      input: UpdateTeacherInput;
    }) =>
      teacherService.updateTeacher(id, input),

    'Teacher updated successfully.'
  );
}

export function useUpdateTeacherStatus() {
  return useTeacherMutation(
    ({ id, status }: {
      id: string;
      status: TeacherStatus;
    }) =>
      teacherService.updateStatus(id, status),

    'Teacher status updated.'
  );
}

export function useDeleteTeacher() {
  return useTeacherMutation(
    (id: string) =>
      teacherService.deleteTeacher(id),

    'Teacher deleted successfully.'
  );
}