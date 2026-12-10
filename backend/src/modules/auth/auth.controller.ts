import type { Request, Response } from 'express';

import { authService } from './auth.service.js';

import { loginSchema, refreshSchema, logoutSchema, changePasswordSchema } from './auth.validation.js';

import { ApiError } from '../../utils/api-error.js';

const auditRequestId = (req: Request): string | null =>
  typeof req.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.id) ? req.id : null;

class AuthController {
  async logoutAll(req: Request, res: Response): Promise<void> {
    if (!req.user || req.authTokenVersion === undefined) {
      throw new ApiError(401, 'Authentication required');
    }
    await authService.logoutAll(req.user.id, req.authTokenVersion, auditRequestId(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      message: 'Logged out from all devices successfully',
    });
  }

  async changePassword(req: Request, res: Response): Promise<void> {
    if (!req.user || req.authTokenVersion === undefined) {
      throw new ApiError(401, 'Authentication required');
    }
    const result = changePasswordSchema.safeParse(req.body);
    if (!result.success) throw new ApiError(400, 'Invalid password change request');

    await authService.changePassword(req.user.id, result.data, req.authTokenVersion, auditRequestId(req));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      message: 'Password changed successfully. Please log in again.',
    });
  }

  async getMe(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required');
    }

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      message: 'User retrieved successfully',
      data: req.user,
    });
  }

  async login(req: Request, res: Response): Promise<void> {
    const result = loginSchema.safeParse(req.body);

    if (!result.success) {
      throw new ApiError(400, 'Invalid login request');
    }

    const data = await authService.login(result.data, auditRequestId(req));

    res.setHeader('Cache-Control', 'no-store');

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data,
    });
  }

  async refresh(req: Request, res: Response): Promise<void> {
  // 1. Validate incoming request
  const result = refreshSchema.safeParse(req.body);

  if (!result.success) {
    throw new ApiError(400, 'Invalid refresh token request');
  }

  // 2. Rotate refresh token
  const data = await authService.refresh(result.data, auditRequestId(req));

  // 3. Prevent token response caching
  res.setHeader('Cache-Control', 'no-store');

  // 4. Return new tokens
  res.status(200).json({
    success: true,
    message: 'Token refreshed successfully',
    data,
  });
  }

  async logout(req: Request, res: Response): Promise<void> {
  const result = logoutSchema.safeParse(req.body);

  if (!result.success) {
    throw new ApiError(400, 'Invalid logout request');
  }

  await authService.logout(result.data, auditRequestId(req));

  res.setHeader('Cache-Control', 'no-store');

  res.status(200).json({
    success: true,
    message: 'Logout successful',
  });
}

}

export const authController = new AuthController();