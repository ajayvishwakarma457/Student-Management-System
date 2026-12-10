import type { Request, RequestHandler } from 'express';

import { userService } from './user.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateUserInput,
  UpdateUserInput,
  UpdateUserStatusInput,
  ResetUserPasswordInput,
  UserQueryInput,
} from './user.validation.js';

import { UserRole } from '../../constants/roles.js';
import { ApiError } from '../../utils/api-error.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import { AuditAction } from '../../constants/audit-events.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import type { AdminAuditContext } from './user.service.js';

async function audited<T>(req: Request, action: AuditEventInput['action'], resourceId: string | null, fn: (ctx: AdminAuditContext) => Promise<T>): Promise<T> {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  if (req.user.role !== UserRole.ADMIN) throw new ApiError(403, 'Forbidden');
  const ctx = { actorId: req.user.id, actorRole: req.user.role, requestId: typeof req.id === 'string' ? req.id : null };
  try { return await fn(ctx); }
  catch (error) {
    // Only definite business rejections; infrastructure/commit ambiguity is not a confirmed failure.
    if (error instanceof ApiError && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ ...ctx, action, resourceId, resourceType: 'USER', outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  }
}
export const userController = {
  // Create user
  createUser: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateUserInput;

    const user =
      await audited(req, AuditAction.USER_CREATED, null, ctx => userService.createUser(data, ctx));

    req.log.info(
      {
        userId: user._id,
        role: user.role,
      },
      'User created successfully'
    );

    res.status(201).json(
      new ApiResponse(
        201,
        user,
        'User created successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get all users
  getAllUsers: (async (_req, res) => {
    const query = res.locals.validated
      .query as UserQueryInput;

    const users =
      await userService.getAllUsers(query);

    res.status(200).json(
      new ApiResponse(
        200,
        users,
        'Users retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Get user by ID
  getUserById: (async (_req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const user =
      await userService.getUserById(id);

    res.status(200).json(
      new ApiResponse(
        200,
        user,
        'User retrieved successfully'
      )
    );
  }) satisfies RequestHandler,

  // Update user details
  updateUser: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const data = res.locals.validated
      .body as UpdateUserInput;

    const user =
      await audited(req, AuditAction.USER_UPDATED, id, ctx => userService.updateUser(id, data, ctx));

    req.log.info(
      {
        userId: id,
        updatedFields: Object.keys(data),
      },
      'User updated successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        user,
        'User updated successfully'
      )
    );
  }) satisfies RequestHandler,

  // Activate or deactivate user
  updateUserStatus: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const data = res.locals.validated
      .body as UpdateUserStatusInput;

    const user =
      await audited(req, data.isActive ? AuditAction.USER_ACTIVATED : AuditAction.USER_DEACTIVATED, id, ctx => userService.updateUserStatus(id, data, ctx));

    const message = user.isActive
      ? 'User account is active'
      : 'User account is inactive';

    req.log.info(
      {
        userId: id,
        isActive: user.isActive,
      },
      'User account status processed successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        user,
        message
      )
    );
  }) satisfies RequestHandler,

  // Reset user password
  resetUserPassword: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    const data = res.locals.validated
      .body as ResetUserPasswordInput;

    await audited(req, AuditAction.PASSWORD_RESET, id, ctx => userService.resetUserPassword(id, data, ctx));

    req.log.info(
      {
        userId: id,
        action: 'PASSWORD_RESET',
      },
      'User password reset successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'User password reset successfully'
      )
    );
  }) satisfies RequestHandler,

  // Delete user
  deleteUser: (async (req, res) => {
    const { id } = res.locals.validated.params as {
      id: string;
    };

    await audited(req, AuditAction.USER_DELETED, id, ctx => userService.deleteUser(id, ctx));

    req.log.info(
      {
        userId: id,
      },
      'User deleted successfully'
    );

    res.status(200).json(
      new ApiResponse(
        200,
        null,
        'User deleted successfully'
      )
    );
  }) satisfies RequestHandler,
};