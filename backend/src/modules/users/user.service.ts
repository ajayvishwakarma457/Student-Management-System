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

import { auditLogService } from '../audit-logs/audit-log.service.js';
import { AuditAction } from '../../constants/audit-events.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';

export type AdminAuditContext = { actorId: string; actorRole: UserRole; requestId: string | null };
async function record(ctx: AdminAuditContext, action: AuditEventInput['action'], resourceId: string, session: ClientSession, severity: AuditEventInput['severity'] = 'INFO', metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ ...ctx, action, resourceId, resourceType: 'USER', outcome: 'SUCCESS', severity, ...(metadata ? { metadata } : {}) }, session);
}
async function transaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try { return await session.withTransaction(() => fn(session)); }
  finally { await session.endSession(); }
}
export const userService = {
  // Create user
  async createUser(data: CreateUserInput, ctx: AdminAuditContext) {
    const password = await hashPassword(data.password);
    return transaction(async session => {
      if (await userRepository.findByEmail(data.email, session)) throw new ApiError(409, 'User with this email already exists');
      const user = await userRepository.create({ ...data, password }, session);
      await record(ctx, AuditAction.USER_CREATED, user._id.toString(), session);
      return user;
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
  async updateUser(id: string, data: UpdateUserInput, ctx: AdminAuditContext) {
    return transaction(async session => {
      const existing = await userRepository.findById(id, session);
      if (!existing) throw new ApiError(404, 'User not found');
      const changedFields: ('name' | 'email')[] = [];
      if (data.name !== undefined && data.name !== existing.name) changedFields.push('name');
      if (data.email !== undefined && data.email !== existing.email) changedFields.push('email');
      if (!changedFields.length) return existing;
      if (changedFields.includes('email') && data.email) {
        const duplicate = await userRepository.findByEmail(data.email, session);
        if (duplicate && duplicate._id.toString() !== id) throw new ApiError(409, 'User with this email already exists');
      }
      const user = await userRepository.updateById(id, data, session);
      if (!user) throw new ApiError(404, 'User not found');
      await record(ctx, AuditAction.USER_UPDATED, id, session, 'INFO', { changedFields });
      return user;
    });
  },

  // Activate or deactivate account
  async updateUserStatus(id: string, data: UpdateUserStatusInput, ctx: AdminAuditContext) {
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
        await record(ctx, data.isActive ? AuditAction.USER_ACTIVATED : AuditAction.USER_DEACTIVATED, id, session, data.isActive ? 'INFO' : 'HIGH', { previousStatus: existingUser.isActive, newStatus: data.isActive });
        return updatedUser;
      });
    } finally {
      await session.endSession();
    }
  },

  // Reset user password
  async resetUserPassword(id: string, data: ResetUserPasswordInput, ctx: AdminAuditContext): Promise<void> {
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
        await record(ctx, AuditAction.PASSWORD_RESET, id, session, 'HIGH');
      });
    } finally {
      await session.endSession();
    }
  },

  // Delete user
  async deleteUser(id: string, ctx: AdminAuditContext): Promise<void> {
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
        await record(ctx, AuditAction.USER_DELETED, id, session, 'HIGH');
      });
    } finally {
      await session.endSession();
    }
  },
};
