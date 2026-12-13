import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { toast } from 'sonner';

import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';

import { queryKeys } from
  '../../../constants/query-keys';

import { resultService } from
  '../services/result.service';

import type { BulkResultInput } from
  '../types/result.types';

function useResultAccess() {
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

export function useResultOptions() {
  const { user, enabled } = useResultAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.results.all,
      'options',
      user?.id,
    ],

    queryFn: () => resultService.getOptions(),

    enabled,
  });
}

export function useResults(examId: string) {
  const { user, enabled } = useResultAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.results.all,
      'exam',
      user?.id,
      examId,
    ],

    queryFn: () =>
      resultService.getResults(examId),

    enabled: enabled && Boolean(examId),
  });
}

export function useReportCard(studentId: string) {
  const { user, enabled } = useResultAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.results.all,
      'report-card',
      user?.id,
      studentId,
    ],

    queryFn: () =>
      resultService.getReportCard(studentId),

    enabled: enabled && Boolean(studentId),
  });
}

function useResultMutation<T, V>(
  mutationFn: (variables: V) => Promise<T>,
  message: string
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.results.all,
        }),

        queryClient.invalidateQueries({
          queryKey: queryKeys.dashboard.all,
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

export function useSaveResults() {
  return useResultMutation(
    (input: BulkResultInput) =>
      resultService.saveBulkResults(input),

    'Results saved successfully.'
  );
}

export function useDeleteResult() {
  return useResultMutation(
    (id: string) =>
      resultService.deleteResult(id),

    'Result deleted successfully.'
  );
}