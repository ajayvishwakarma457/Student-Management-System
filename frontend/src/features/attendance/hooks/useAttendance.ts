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

import { attendanceService } from
  '../services/attendance.service';

import type {
  AttendanceFilters,
  BulkAttendanceInput,
} from '../types/attendance.types';

function useAttendanceAccess() {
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

export function useAttendanceOptions() {
  const { user, enabled } = useAttendanceAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.attendance.all,
      'options',
      user?.id,
    ],

    queryFn: () =>
      attendanceService.getOptions(),

    enabled,
  });
}

export function useAttendance(
  filters: AttendanceFilters
) {
  const { user, enabled } = useAttendanceAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.attendance.all,
      'daily',
      user?.id,
      filters,
    ],

    queryFn: () =>
      attendanceService.getAttendance(filters),

    enabled:
      enabled &&
      Boolean(filters.courseId) &&
      Boolean(filters.subjectId) &&
      Boolean(filters.date),
  });
}

export function useStudentAttendanceReport(
  studentId: string,
  subjectId?: string
) {
  const { user, enabled } = useAttendanceAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.attendance.all,
      'student-report',
      user?.id,
      studentId,
      subjectId,
    ],

    queryFn: () =>
      attendanceService.getStudentReport(
        studentId,
        subjectId
      ),

    enabled: enabled && Boolean(studentId),
  });
}

export function useSaveAttendance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: BulkAttendanceInput) =>
      attendanceService.saveBulkAttendance(input),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.attendance.all,
        }),

        queryClient.invalidateQueries({
          queryKey: queryKeys.dashboard.all,
        }),

        queryClient.invalidateQueries({
          queryKey: queryKeys.studentPortal.all,
        }),

        queryClient.invalidateQueries({
          queryKey: queryKeys.teacherPortal.all,
        }),
      ]);


      await queryClient.invalidateQueries({
  queryKey: queryKeys.teacherPortal.all,
});

await queryClient.invalidateQueries({
  queryKey: queryKeys.studentPortal.all,
});

      toast.success('Attendance saved successfully.');
    },

    onError: (error) => {
      toast.error(error.message);
    },
  });
}