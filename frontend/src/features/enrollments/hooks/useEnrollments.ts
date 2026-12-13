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

import { enrollmentService } from
  '../services/enrollment.service';

import type {
  EnrollmentFilters,
  CreateEnrollmentInput,
  UpdateEnrollmentInput,
  EnrollmentStatus,
} from '../types/enrollment.types';

function useEnrollmentAccess() {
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


export function useEnrollments(
  filters: EnrollmentFilters
) {
  const { user, enabled } = useEnrollmentAccess();

  const debouncedSearch = useDebounce(
    filters.search,
    300
  );

  const queryFilters = {
    ...filters,
    search: debouncedSearch,
  };

  return useQuery({
    queryKey: [
      ...queryKeys.enrollments.lists(),
      user?.id,
      queryFilters,
    ],

    queryFn: () =>
      enrollmentService.getEnrollments(queryFilters),

    enabled,
  });
}


export function useEnrollment(id: string) {
  const { user, enabled } = useEnrollmentAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.enrollments.detail(id),
      user?.id,
    ],

    queryFn: () =>
      enrollmentService.getEnrollment(id),

    enabled: enabled && Boolean(id),
  });
}

export function useEnrollmentOptions() {
  const { user, enabled } = useEnrollmentAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.enrollments.all,
      'options',
      user?.id,
    ],

    queryFn: () =>
      enrollmentService.getOptions(),

    enabled,

    staleTime: 0,
    refetchOnMount: 'always',
  });
}

function useEnrollmentMutation<T, V>(
  mutationFn: (variables: V) => Promise<T>,
  message: string
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,

  onSuccess: async () => {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: queryKeys.enrollments.all,
    }),

    queryClient.invalidateQueries({
      queryKey: queryKeys.students.all,
    }),

    queryClient.invalidateQueries({
      queryKey: queryKeys.courses.all,
    }),

    queryClient.invalidateQueries({
      queryKey: queryKeys.dashboard.all,
    }),

    // NEW: Step 13.18
    queryClient.invalidateQueries({
      queryKey: queryKeys.attendance.all,
    }),
  ]);


  await queryClient.invalidateQueries({
  queryKey: queryKeys.results.all,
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

export function useCreateEnrollment() {
  return useEnrollmentMutation(
    (input: CreateEnrollmentInput) =>
      enrollmentService.createEnrollment(input),

    'Enrollment created successfully.'
  );
}

export function useUpdateEnrollment() {
  return useEnrollmentMutation(
    ({ id, input }: {
      id: string;
      input: UpdateEnrollmentInput;
    }) =>
      enrollmentService.updateEnrollment(id, input),

    'Enrollment updated successfully.'
  );
}

export function useUpdateEnrollmentStatus() {
  return useEnrollmentMutation(
    ({ id, status }: {
      id: string;
      status: EnrollmentStatus;
    }) =>
      enrollmentService.updateStatus(id, status),

    'Enrollment status updated successfully.'
  );
}

export function useDeleteEnrollment() {
  return useEnrollmentMutation(
    (id: string) =>
      enrollmentService.deleteEnrollment(id),

    'Enrollment deleted successfully.'
  );
}