import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { toast } from 'sonner';

import { queryKeys } from
  '../../../constants/query-keys';

import { useStudentAccess } from
  '../../students/hooks/useStudents';

import { studentProfileService } from
  '../services/student-profile.service';

import type { StudentProfileInput } from
  '../types/student-profile.types';

export function useStudentProfile(studentId: string) {
  const { user, enabled } = useStudentAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.studentProfiles.detail(studentId),
      user?.id,
    ],
    queryFn: () =>
      studentProfileService.getProfile(studentId),
    enabled: enabled && Boolean(studentId),
  });
}

function useProfileMutation<T, V>(
  mutationFn: (variables: V) => Promise<T>,
  message: string
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.studentProfiles.all,
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.students.all,
        }),
      ]);

      toast.success(message);
    },

    onError: (error) => {
      toast.error(error.message);
    },
  });
}

interface ProfileVariables {
  studentId: string;
  input: StudentProfileInput;
}

export function useCreateStudentProfile() {
  return useProfileMutation(
    ({ studentId, input }: ProfileVariables) =>
      studentProfileService.createProfile(
        studentId,
        input
      ),
    'Student profile created.'
  );
}

export function useUpdateStudentProfile() {
  return useProfileMutation(
    ({ studentId, input }: ProfileVariables) =>
      studentProfileService.updateProfile(
        studentId,
        input
      ),
    'Student profile updated.'
  );
}

export function useDeleteStudentProfile() {
  return useProfileMutation(
    (studentId: string) =>
      studentProfileService.deleteProfile(studentId),
    'Student profile deleted.'
  );
}