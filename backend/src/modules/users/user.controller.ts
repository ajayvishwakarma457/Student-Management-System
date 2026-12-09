import type { RequestHandler } from 'express';

import { userService } from './user.service.js';

import { ApiResponse } from '../../utils/api-response.js';

import type {
  CreateUserInput,
  UpdateUserInput,
  UpdateUserStatusInput,
  ResetUserPasswordInput,
  UserQueryInput,
} from './user.validation.js';

export const userController = {
  // Create user
  createUser: (async (req, res) => {
    const data = res.locals.validated
      .body as CreateUserInput;

    const user =
      await userService.createUser(data);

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
      await userService.updateUser(id, data);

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
      await userService.updateUserStatus(id, data);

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

    await userService.resetUserPassword(id, data);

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

    await userService.deleteUser(id);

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