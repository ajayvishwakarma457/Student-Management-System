import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { toast } from 'sonner';

import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';
import { useDebounce } from '../../../hooks/useDebounce';

import { queryKeys } from
  '../../../constants/query-keys';

import { examService } from
  '../services/exam.service';

import type {
  ExamFilters,
  ExamInput,
  ExamStatus,
} from '../types/exam.types';

function useExamAccess() {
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
      user?.role === ROLES.ADMIN,
  };
}

export function useExams(filters: ExamFilters) {
  const { user, enabled } = useExamAccess();

  const debouncedSearch = useDebounce(filters.search, 300);
  const queryFilters = { ...filters, search: debouncedSearch };

  return useQuery({
    queryKey: [
      ...queryKeys.exams.lists(),
      user?.id,
      queryFilters,
    ],

    queryFn: () => examService.getExams(queryFilters),

    enabled,
  });
}

export function useExam(id: string) {
  const { user, enabled } = useExamAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.exams.detail(id),
      user?.id,
    ],

    queryFn: () => examService.getExam(id),

    enabled: enabled && Boolean(id),
  });
}

export function useExamOptions() {
  const { user, enabled } = useExamAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.exams.all,
      'options',
      user?.id,
    ],

    queryFn: () => examService.getOptions(),

    enabled,
  });
}

function useExamMutation<T, V>(
  mutationFn: (variables: V) => Promise<T>,
  message: string
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.exams.all,
        }),

        queryClient.invalidateQueries({
          queryKey: queryKeys.dashboard.all,
        }),

        queryClient.invalidateQueries({
          queryKey: queryKeys.results.all,
        }),

        queryClient.invalidateQueries({
          queryKey: queryKeys.teacherPortal.all,
        }),

        queryClient.invalidateQueries({
          queryKey: queryKeys.studentPortal.all,
        }),
      ]);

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

export function useCreateExam() {
  return useExamMutation(
    (input: ExamInput) =>
      examService.createExam(input),

    'Exam created successfully.'
  );
}

export function useUpdateExam() {
  return useExamMutation(
    ({ id, input }: {
      id: string;
      input: ExamInput;
    }) => examService.updateExam(id, input),

    'Exam updated successfully.'
  );
}

export function useUpdateExamStatus() {
  return useExamMutation(
    ({ id, status }: {
      id: string;
      status: ExamStatus;
    }) => examService.updateStatus(id, status),

    'Exam status updated successfully.'
  );
}

export function useDeleteExam() {
  return useExamMutation(
    (id: string) => examService.deleteExam(id),

    'Exam deleted successfully.'
  );
}