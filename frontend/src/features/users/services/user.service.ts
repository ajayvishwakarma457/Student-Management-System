import { env } from '../../../config/env';

import { useAuthStore } from '../../../stores';

import { ROLES } from '../../../constants/roles';

import { ApiError } from '../../../utils/api-error';

import { userSchema } from '../schemas/user.schema';

import { usersMock } from '../mocks/users.mock';

import type {
  User,
  UserFilters,
  UserListResponse,
  CreateUserInput,
  UpdateUserInput,
} from '../types/user.types';

let users: User[] = structuredClone(usersMock);

function ensureMockAdmin() {
  if (
    !env.IS_DEVELOPMENT ||
    !env.ENABLE_MOCK_AUTH ||
    useAuthStore.getState().user?.role !== ROLES.ADMIN
  ) {
    throw new ApiError(
      'Access denied.',
      'FORBIDDEN',
      403
    );
  }
}

function findUser(id: string): User {
  const user = users.find(
    (item) => item.id === id
  );

  if (!user) {
    throw new ApiError(
      'User not found.',
      'NOT_FOUND',
      404
    );
  }

  return user;
}

function ensureMutableUser(user: User) {
  const currentUser =
    useAuthStore.getState().user;

  if (
    user.id === 'mock-admin' ||
    user.id === currentUser?.id ||
    user.email === currentUser?.email
  ) {
    throw new ApiError(
      'The current or protected administrator account cannot be modified.',
      'FORBIDDEN',
      403
    );
  }
}

function ensureUniqueEmail(
  email: string,
  excludeId?: string
) {
  const exists = users.some(
    (user) =>
      user.email.toLowerCase() ===
        email.toLowerCase() &&
      user.id !== excludeId
  );

  if (exists) {
    throw new ApiError(
      'Email already exists.',
      'CONFLICT',
      409
    );
  }
}

export const userService = {
  async getUsers(
    filters: UserFilters
  ): Promise<UserListResponse> {
    ensureMockAdmin();

    const search =
      filters.search?.trim().toLowerCase() ?? '';

    let result = users.filter((user) => {
      const matchesSearch =
        user.name.toLowerCase().includes(search) ||
        user.email.toLowerCase().includes(search);

      const matchesRole =
        !filters.role ||
        filters.role === 'ALL' ||
        user.role === filters.role;

      const matchesStatus =
        !filters.status ||
        filters.status === 'ALL' ||
        user.isActive ===
          (filters.status === 'ACTIVE');

      return (
        matchesSearch &&
        matchesRole &&
        matchesStatus
      );
    });

    result = [...result].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    const total = result.length;

    const limit = Math.min(
      100,
      Math.max(1, Math.trunc(filters.limit) || 10)
    );

    const totalPages = Math.max(
      1,
      Math.ceil(total / limit)
    );

    const page = Math.min(
      totalPages,
      Math.max(1, Math.trunc(filters.page) || 1)
    );

    const start = (page - 1) * limit;

    return {
      items: structuredClone(
        result.slice(start, start + limit)
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  },

  async getUserById(id: string): Promise<User> {
    ensureMockAdmin();

    return structuredClone(findUser(id));
  },

  async createUser(
    input: CreateUserInput
  ): Promise<User> {
    ensureMockAdmin();

    const data = userSchema.parse(input);

    ensureUniqueEmail(data.email);

    const now = new Date().toISOString();

    const user: User = {
      id: crypto.randomUUID(),
      ...data,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    users = [...users, user];

    return structuredClone(user);
  },

  async updateUser(
    id: string,
    input: UpdateUserInput
  ): Promise<User> {
    ensureMockAdmin();

    const existingUser = findUser(id);

    ensureMutableUser(existingUser);

    const data = userSchema.parse(input);

    ensureUniqueEmail(data.email, id);

    const updatedUser: User = {
      ...existingUser,
      ...data,
      updatedAt: new Date().toISOString(),
    };

    users = users.map((user) =>
      user.id === id ? updatedUser : user
    );

    return structuredClone(updatedUser);
  },

  async updateUserStatus(
    id: string,
    isActive: boolean
  ): Promise<User> {
    ensureMockAdmin();

    const existingUser = findUser(id);

    ensureMutableUser(existingUser);

    const updatedUser: User = {
      ...existingUser,
      isActive,
      updatedAt: new Date().toISOString(),
    };

    users = users.map((user) =>
      user.id === id ? updatedUser : user
    );

    return structuredClone(updatedUser);
  },

  async deleteUser(id: string): Promise<void> {
    ensureMockAdmin();

    const user = findUser(id);

    ensureMutableUser(user);

    users = users.filter(
      (item) => item.id !== id
    );
  },
};