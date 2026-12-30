import { useQuery } from '@tanstack/react-query';

import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';

import { queryKeys } from
  '../../../constants/query-keys';

import { studentPortalService } from
  '../services/student-portal.service';

import type {
  StudentResource,
  StudentCoursesQueryParams,
  StudentAttendanceQueryParams,
  StudentExamsQueryParams,
  StudentResultsQueryParams,
  StudentReportCardQueryParams,
} from '../types/student-portal.types';


function useStudentAccess() {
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
      user?.role === ROLES.STUDENT,
  };
}

export function useStudentDashboard() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'dashboard',
      user?.id,
    ],

    queryFn: ({ signal }) =>
      studentPortalService.getDashboard(signal),

    enabled,
  });
}

export function useStudentCourses(
  params: StudentCoursesQueryParams = {}
) {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'courses',
      user?.id,
      params,
    ],

    queryFn: ({ signal }) =>
      studentPortalService.getCourses(
        params,
        signal
      ),

    enabled,

    staleTime: 30_000,

    placeholderData: undefined,
  });
}

export function useStudentAttendance(
  params: StudentAttendanceQueryParams = {}
) {
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'attendance',
      user?.id,
      params,
    ],

    queryFn: ({ signal }) =>
      studentPortalService.getAttendance(params, signal),

    enabled,

    staleTime: 30_000,

    placeholderData: undefined,
  });
}

export function useStudentExams(
  params: StudentExamsQueryParams = {}
) {
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'exams',
      user?.id,
      params,
    ],
    queryFn: ({ signal }) =>
      studentPortalService.getExams(params, signal),
    enabled,
    staleTime: 30_000,
    placeholderData: undefined,
  });
}

export function useStudentResources(
  resource: StudentResource
) {
  const { user, enabled } = useStudentAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      resource,
      user?.id,
    ],

    queryFn: () =>
      studentPortalService.getResources(resource),

    enabled,
  });
}

export function useStudentProfile() {
  const { user, enabled } = useStudentAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'profile',
      user?.id,
    ],

    queryFn: () =>
      studentPortalService.getProfile(),

    enabled,
  });
}

export function useStudentReportCard() {
  const { user, enabled } = useStudentAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'report-card',
      user?.id,
    ],

    queryFn: () =>
      studentPortalService.getReportCard(),

    enabled,
  });
}

export function useStudentResults(
  params: StudentResultsQueryParams = {}
) {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'results',
      user?.id,
      params,
    ],

    queryFn: ({ signal }) =>
      studentPortalService.getResults(
        params,
        signal
      ),

    enabled,

    staleTime: 30_000,

    placeholderData: undefined,
  });
}

export function useStudentReportCardData(
  params: StudentReportCardQueryParams = {}
) {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'report-card',
      user?.id,
      params,
    ],

    queryFn: ({ signal }) =>
      studentPortalService.getReportCardData(
        params,
        signal
      ),

    enabled,

    staleTime: 30_000,

    placeholderData: undefined,
  });
}


// ============================================
// Basic Student Profile
// ============================================

export function useStudentBasicProfile() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'basic-profile',
      enabled ? user?.id : undefined,
    ],

    queryFn: ({ signal }) =>
      studentPortalService.getBasicProfile(signal),

    enabled,

    staleTime: 30_000,

    placeholderData: undefined,
  });
}


// ============================================
// Detailed Student Profile
// ============================================

export function useStudentDetailedProfile() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.studentPortal.all,
      'detailed-profile',
      enabled ? user?.id : undefined,
    ],

    queryFn: ({ signal }) =>
      studentPortalService.getDetailedProfile(signal),

    enabled,

    staleTime: 30_000,

    placeholderData: undefined,
  });
}