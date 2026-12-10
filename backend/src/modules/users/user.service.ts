import { refreshTokenRepository } from '../auth/refresh-token.repository.js';

import { hashPassword } from '../../utils/password.js';

import { userRepository } from './user.repository.js';

import { Student } from '../students/student.model.js';
import { Teacher } from '../teachers/teacher.model.js';

import { UserRole } from '../../constants/roles.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  CreateUserInput,
  UpdateUserInput,
  UpdateUserStatusInput,
  ResetUserPasswordInput,
  UserQueryInput,
} from './user.validation.js';

// Protect the last active administrator
const ensureAdminCanBeRemoved = async (
  role: UserRole,
  isActive: boolean
): Promise<void> => {
  if (role !== UserRole.ADMIN || !isActive) {
    return;
  }

  const activeAdmins =
    await userRepository.countActiveAdmins();

  if (activeAdmins <= 1) {
    throw new ApiError(
      409,
      'Cannot remove the last active administrator'
    );
  }
};

export const userService = {
  // Create user
  async createUser(data: CreateUserInput) {
    const existingUser =
      await userRepository.findByEmail(data.email);

    if (existingUser) {
      throw new ApiError(
        409,
        'User with this email already exists'
      );
    }

    const hashedPassword = await hashPassword(data.password);

    return userRepository.create({
      ...data,
      password: hashedPassword,
    });
  },

  // Get all users
  async getAllUsers(query: UserQueryInput) {
    return userRepository.findAll(query);
  },

  // Get user by ID
  async getUserById(id: string) {
    const user =
      await userRepository.findById(id);

    if (!user) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    return user;
  },

  // Update user details
  async updateUser(
    id: string,
    data: UpdateUserInput
  ) {
    const existingUser =
      await userRepository.findById(id);

    if (!existingUser) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    // Prevent duplicate email
    if (
      data.email &&
      data.email !== existingUser.email
    ) {
      const userWithEmail =
        await userRepository.findByEmail(data.email);

      if (
        userWithEmail &&
        userWithEmail._id.toString() !==
          existingUser._id.toString()
      ) {
        throw new ApiError(
          409,
          'User with this email already exists'
        );
      }
    }

    const updatedUser =
      await userRepository.updateById(id, data);

    if (!updatedUser) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    return updatedUser;
  },

  // Activate or deactivate account
  async updateUserStatus(
    id: string,
    data: UpdateUserStatusInput
  ) {
    const existingUser =
      await userRepository.findById(id);

    if (!existingUser) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    // Return existing user if status is unchanged
    if (existingUser.isActive === data.isActive) {
      // Ensure inactive users have no active refresh sessions
      if (!data.isActive) {
        await refreshTokenRepository.revokeAllByUserId(
          existingUser._id
        );
      }

      return existingUser;
    }

    // Protect the last active administrator
    if (!data.isActive) {
      await ensureAdminCanBeRemoved(
        existingUser.role,
        existingUser.isActive
      );
    }

    const updatedUser =
      await userRepository.updateStatus(
        id,
        data.isActive
      );

    if (!updatedUser) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    // Revoke all sessions when account is deactivated
    if (!data.isActive) {
      await refreshTokenRepository.revokeAllByUserId(
        updatedUser._id
      );
    }

    return updatedUser;
  },

  // Reset user password
  async resetUserPassword(
    id: string,
    data: ResetUserPasswordInput
  ): Promise<void> {
    const existingUser =
      await userRepository.findById(id);

    if (!existingUser) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    // Hash the new password
    const hashedPassword =
      await hashPassword(data.password);

    // Update the password
    const updatedUser =
      await userRepository.updatePassword(
        id,
        hashedPassword
      );

    if (!updatedUser) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    // Revoke all existing refresh token sessions
    await refreshTokenRepository.revokeAllByUserId(
      updatedUser._id
    );
  },

  // Delete user
  async deleteUser(id: string): Promise<void> {
    const existingUser =
      await userRepository.findById(id);

    if (!existingUser) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    // Protect the last active administrator
    await ensureAdminCanBeRemoved(
      existingUser.role,
      existingUser.isActive
    );

    // Check database relationships
    const [linkedStudent, linkedTeacher] =
      await Promise.all([
        Student.exists({
          userId: id,
        }),

        Teacher.exists({
          userId: id,
        }),
      ]);

    if (linkedStudent) {
      throw new ApiError(
        409,
        'Cannot delete user linked to a student'
      );
    }

    if (linkedTeacher) {
      throw new ApiError(
        409,
        'Cannot delete user linked to a teacher'
      );
    }

    // Delete user
    const deletedUser =
      await userRepository.deleteById(id);

    if (!deletedUser) {
      throw new ApiError(
        404,
        'User not found'
      );
    }

    // Revoke all existing refresh token sessions
    await refreshTokenRepository.revokeAllByUserId(
      deletedUser._id
    );
  },
};