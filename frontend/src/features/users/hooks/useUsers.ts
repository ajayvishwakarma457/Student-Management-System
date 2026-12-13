import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { toast } from 'sonner';

import { useAuthStore } from '../../../stores';
import { useDebounce } from '../../../hooks/useDebounce';

import { ROLES } from '../../../constants/roles';

import { env } from '../../../config/env';

import { queryKeys } from '../../../constants/query-keys';

import { userService } from '../services/user.service';

import type {
  UserFilters,
  CreateUserInput,
  UpdateUserInput,
} from '../types/user.types';

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong.';
}

export function useUsers(filters: UserFilters) {
  const user = useAuthStore(
    (state) => state.user
  );

  const debouncedSearch = useDebounce(filters.search, 300);
  const queryFilters = { ...filters, search: debouncedSearch };

  return useQuery({
    queryKey: [
      ...queryKeys.users.lists(),
      user?.id,
      queryFilters,
    ],

    queryFn: () =>
      userService.getUsers(queryFilters),

    enabled:
      env.ENABLE_MOCK_AUTH &&
      user?.role === ROLES.ADMIN,
  });
}

export function useUser(id: string) {
  const user = useAuthStore(
    (state) => state.user
  );

  return useQuery({
    queryKey: [
      ...queryKeys.users.detail(id),
      user?.id,
    ],

    queryFn: () =>
      userService.getUserById(id),

    enabled:
      Boolean(id) &&
      env.ENABLE_MOCK_AUTH &&
      user?.role === ROLES.ADMIN,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateUserInput) =>
      userService.createUser(input),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.users.all,
      });

      toast.success('User created successfully.');
    },

    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateUserInput;
    }) => userService.updateUser(id, input),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.users.all,
      });

      toast.success('User updated successfully.');
    },

    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

export function useUpdateUserStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      isActive,
    }: {
      id: string;
      isActive: boolean;
    }) =>
      userService.updateUserStatus(
        id,
        isActive
      ),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.users.all,
      });

      toast.success('User status updated.');
    },

    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      userService.deleteUser(id),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.users.all,
      });

      toast.success('User deleted successfully.');
    },

    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}