import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { toast } from 'sonner';

import { env } from '../../../config/env';
import { useAuthStore } from '../../../stores';
import { useDebounce } from '../../../hooks/useDebounce';
import { ROLES } from '../../../constants/roles';

import { queryKeys } from
  '../../../constants/query-keys';

import { academicService } from
  '../services/academic.service';

import type {
  AcademicKind,
  AcademicFilters,
  AcademicFormInput,
  AcademicStatus,
} from '../types/academic.types';

function useAcademicAccess() {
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

export function useAcademicList(
  kind: AcademicKind,
  filters: AcademicFilters
) {
  const { user, enabled } = useAcademicAccess();

  const debouncedSearch = useDebounce(filters.search, 300);
  const queryFilters = { ...filters, search: debouncedSearch };

  return useQuery({
    queryKey: [
      ...queryKeys[kind].lists(),
      user?.id,
      queryFilters,
    ],

    queryFn: () =>
      academicService.getList(kind, queryFilters),

    enabled,
  });
}

export function useAcademicDetails(
  kind: AcademicKind,
  id: string
) {
  const { user, enabled } = useAcademicAccess();

  return useQuery({
    queryKey: [
      ...queryKeys[kind].detail(id),
      user?.id,
    ],

    queryFn: () =>
      academicService.getById(kind, id),

    enabled: enabled && Boolean(id),
  });
}

export function useAcademicParents(
  kind: AcademicKind
) {
  const { user, enabled } = useAcademicAccess();

  const parentKeys = kind === 'courses'
    ? queryKeys.teachers
    : queryKeys.courses;

  return useQuery({
    queryKey: [
      ...parentKeys.all,
      'academic-options',
      user?.id,
    ],

    queryFn: () =>
      academicService.getParentOptions(kind),

    enabled,
  });
}

function useAcademicMutation<T, V>(
  mutationFn: (variables: V) => Promise<T>,
  message: string
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,

onSuccess: async () => {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: queryKeys.teachers.all,
    }),

    queryClient.invalidateQueries({
      queryKey: queryKeys.courses.all,
    }),

    queryClient.invalidateQueries({
      queryKey: queryKeys.subjects.all,
    }),

    queryClient.invalidateQueries({
      queryKey: queryKeys.enrollments.all,
    }),

    queryClient.invalidateQueries({
      queryKey: queryKeys.attendance.all,
    }),

    // NEW: Step 13.19
    queryClient.invalidateQueries({
      queryKey: queryKeys.exams.all,
    }),
  ]);

  await queryClient.invalidateQueries({
  queryKey: queryKeys.results.all,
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

export function useCreateAcademic(
  kind: AcademicKind
) {
  return useAcademicMutation(
    (input: AcademicFormInput) =>
      academicService.create(kind, input),

    'Record created successfully.'
  );
}

export function useUpdateAcademic(
  kind: AcademicKind
) {
  return useAcademicMutation(
    ({ id, input }: {
      id: string;
      input: AcademicFormInput;
    }) =>
      academicService.update(kind, id, input),

    'Record updated successfully.'
  );
}

export function useUpdateAcademicStatus(
  kind: AcademicKind
) {
  return useAcademicMutation(
    ({ id, status }: {
      id: string;
      status: AcademicStatus;
    }) =>
      academicService.updateStatus(
        kind,
        id,
        status
      ),

    'Status updated successfully.'
  );
}

export function useDeleteAcademic(
  kind: AcademicKind
) {
  return useAcademicMutation(
    (id: string) =>
      academicService.remove(kind, id),

    'Record deleted successfully.'
  );
}