import type { Role } from '../../../constants/roles';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  role: Role;
}

export type UpdateUserInput = CreateUserInput;

export interface UserFilters {
  search?: string;
  role?: Role | 'ALL';
  status?: 'ALL' | 'ACTIVE' | 'INACTIVE';
  page: number;
  limit: number;
}

export interface UserListResponse {
  items: User[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}