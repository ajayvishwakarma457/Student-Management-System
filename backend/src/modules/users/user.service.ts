import mongoose, { type ClientSession } from 'mongoose';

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
  isActive: boolean,
  session: ClientSession
): Promise<void> => {
  if (role !== UserRole.ADMIN || !isActive) {
    return;
  }

  const activeAdmins =
    await userRepository.countActiveAdmins(session);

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
  async updateUserStatus(id: string, data: UpdateUserStatusInput) {
    const session = await mongoose.startSession();
    try {
      return await session.withTransaction(async () => {
        const existingUser = await userRepository.findById(id, session);
        if (!existingUser) {
          throw new ApiError(404, 'User not found');
        }
        if (existingUser.isActive === data.isActive) {
          if (!data.isActive) {
            await refreshTokenRepository.revokeAllByUserId(existingUser._id, session);
          }
          return existingUser;
        }
        if (!data.isActive) {
          await ensureAdminCanBeRemoved(existingUser.role, existingUser.isActive, session);
        }
        const updatedUser = await userRepository.updateStatus(id, data.isActive, session);
        if (!updatedUser) {
          throw new ApiError(404, 'User not found');
        }
        if (!data.isActive) {
          await refreshTokenRepository.revokeAllByUserId(updatedUser._id, session);
        }
        return updatedUser;
      });
    } finally {
      await session.endSession();
    }
  },

  // Reset user password
  async resetUserPassword(id: string, data: ResetUserPasswordInput): Promise<void> {
    // Hash outside the transaction to keep it short.
    const hashedPassword = await hashPassword(data.password);
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const updatedUser = await userRepository.updatePassword(id, hashedPassword, session);
        if (!updatedUser) {
          throw new ApiError(404, 'User not found');
        }
        await refreshTokenRepository.revokeAllByUserId(updatedUser._id, session);
      });
    } finally {
      await session.endSession();
    }
  },

  // Delete user
  async deleteUser(id: string): Promise<void> {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const existingUser = await userRepository.findById(id, session);
        if (!existingUser) {
          throw new ApiError(404, 'User not found');
        }
        await ensureAdminCanBeRemoved(existingUser.role, existingUser.isActive, session);

        // Do not run parallel queries within a transaction.
        const linkedStudent = await Student.exists({ userId: id }).session(session);
        if (linkedStudent) {
          throw new ApiError(409, 'Cannot delete user linked to a student');
        }
        const linkedTeacher = await Teacher.exists({ userId: id }).session(session);
        if (linkedTeacher) {
          throw new ApiError(409, 'Cannot delete user linked to a teacher');
        }
        const deletedUser = await userRepository.deleteById(id, session);
        if (!deletedUser) {
          throw new ApiError(404, 'User not found');
        }
        await refreshTokenRepository.revokeAllByUserId(deletedUser._id, session);
      });
    } finally {
      await session.endSession();
    }
  },
};
