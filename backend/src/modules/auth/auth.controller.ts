import type { Request, Response } from 'express';

import { authService } from './auth.service.js';
import { verifyRefreshToken } from '../../utils/jwt.js';

import {
  loginSchema,
  refreshSchema,
  logoutSchema,
  changePasswordSchema,
  browserRefreshSchema,
} from './auth.validation.js';

import {
  setRefreshCookie,
  getRefreshCookie,
  clearRefreshCookie,
} from './auth-cookie.js';

import { ApiError } from '../../utils/api-error.js';

const auditRequestId = (
  req: Request
): string | null =>
  typeof req.id === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    req.id
  )
    ? req.id
    : null;




function ownsRefreshCookie(req: Request): boolean {
  if (
    !req.user ||
    req.authTokenVersion === undefined
  ) {
    return false;
  }

  try {
    const refreshToken = getRefreshCookie(req);

    const payload = verifyRefreshToken(refreshToken);

    return (
      payload.sub === req.user.id &&
      payload.tokenVersion === req.authTokenVersion
    );
  } catch {
    return false;
  }
}

class AuthController {
  // ===============================
  // Existing Logout All
  // ===============================

  async logoutAll(
    req: Request,
    res: Response
  ): Promise<void> {
    if (
      !req.user ||
      req.authTokenVersion === undefined
    ) {
      throw new ApiError(
        401,
        'Authentication required'
      );
    }

    await authService.logoutAll(
      req.user.id,
      req.authTokenVersion,
      auditRequestId(req)
    );

    res.setHeader('Cache-Control', 'no-store');

    res.status(200).json({
      success: true,
      message:
        'Logged out from all devices successfully',
    });
  }

  // ===============================
  // Existing Change Password
  // ===============================

  async changePassword(
    req: Request,
    res: Response
  ): Promise<void> {
    if (
      !req.user ||
      req.authTokenVersion === undefined
    ) {
      throw new ApiError(
        401,
        'Authentication required'
      );
    }

    const result = changePasswordSchema.safeParse(
      req.body
    );

    if (!result.success) {
      throw new ApiError(
        400,
        'Invalid password change request'
      );
    }

    await authService.changePassword(
      req.user.id,
      result.data,
      req.authTokenVersion,
      auditRequestId(req)
    );

    res.setHeader('Cache-Control', 'no-store');

    res.status(200).json({
      success: true,
      message:
        'Password changed successfully. Please log in again.',
    });
  }

  // ===============================
  // Get Current User
  // ===============================

  async getMe(
    req: Request,
    res: Response
  ): Promise<void> {
    if (!req.user) {
      throw new ApiError(
        401,
        'Authentication required'
      );
    }

    res.setHeader('Cache-Control', 'no-store');

    res.status(200).json({
      success: true,
      message: 'User retrieved successfully',
      data: req.user,
    });
  }

  // ===============================
  // Existing Login API
  // ===============================

  async login(
    req: Request,
    res: Response
  ): Promise<void> {
    const result = loginSchema.safeParse(
      req.body
    );

    if (!result.success) {
      throw new ApiError(
        400,
        'Invalid login request'
      );
    }

    const data = await authService.login(
      result.data,
      auditRequestId(req)
    );

    res.setHeader('Cache-Control', 'no-store');

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data,
    });
  }

  // ===============================
  // Existing Refresh API
  // ===============================

  async refresh(
    req: Request,
    res: Response
  ): Promise<void> {
    const result = refreshSchema.safeParse(
      req.body
    );

    if (!result.success) {
      throw new ApiError(
        400,
        'Invalid refresh token request'
      );
    }

    const data = await authService.refresh(
      result.data,
      auditRequestId(req)
    );

    res.setHeader('Cache-Control', 'no-store');

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      data,
    });
  }

  // ===============================
  // Existing Logout API
  // ===============================

  async logout(
    req: Request,
    res: Response
  ): Promise<void> {
    const result = logoutSchema.safeParse(
      req.body
    );

    if (!result.success) {
      throw new ApiError(
        400,
        'Invalid logout request'
      );
    }

    await authService.logout(
      result.data,
      auditRequestId(req)
    );

    res.setHeader('Cache-Control', 'no-store');

    res.status(200).json({
      success: true,
      message: 'Logout successful',
    });
  }

  // ===============================
  // NEW: Browser Login
  // ===============================

  async browserLogin(
    req: Request,
    res: Response
  ): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');

    const result = loginSchema.safeParse(
      req.body
    );

    if (!result.success) {
      throw new ApiError(
        400,
        'Invalid login request'
      );
    }

    const data = await authService.login(
      result.data,
      auditRequestId(req)
    );

    // Store refresh token in HttpOnly cookie.
    setRefreshCookie(res, data.refreshToken);

    // Never return the refresh token in browser JSON.
    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: data.user,
        accessToken: data.accessToken,
      },
    });
  }

  // ===============================
  // NEW: Browser Refresh
  // ===============================

  async browserRefresh(
    req: Request,
    res: Response
  ): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');

    const validation =
      browserRefreshSchema.safeParse(req.body);

    if (!validation.success) {
      throw new ApiError(
        400,
        'Invalid browser refresh request'
      );
    }

    try {
      const refreshToken = getRefreshCookie(req);

      const data = await authService.refresh(
        { refreshToken },
        auditRequestId(req)
      );

      // Replace the old refresh cookie.
      setRefreshCookie(res, data.refreshToken);

      res.status(200).json({
        success: true,
        message: 'Token refreshed successfully',
        data: {
          accessToken: data.accessToken,
        },
      });
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.statusCode === 401 ||
          error.statusCode === 403)
      ) {
        clearRefreshCookie(res);
      }

      throw error;
    }
  }

  async browserLogout(
  req: Request,
  res: Response
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  const validation =
    browserRefreshSchema.safeParse(req.body);

  if (!validation.success) {
    throw new ApiError(
      400,
      'Invalid browser logout request'
    );
  }

  let refreshToken: string | null = null;

  try {
    refreshToken = getRefreshCookie(req);
  } catch (error) {
    if (
      !(error instanceof ApiError) ||
      error.statusCode !== 401
    ) {
      throw error;
    }
  }

  // Revoke the existing browser session.
  if (refreshToken) {
    await authService.logout(
      { refreshToken },
      auditRequestId(req)
    );
  }

  // Remove the browser cookie.
  clearRefreshCookie(res);

  res.status(200).json({
    success: true,
    message: 'Logout successful',
  });
}


async browserLogoutAll(
  req: Request,
  res: Response
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (
    !req.user ||
    req.authTokenVersion === undefined
  ) {
    throw new ApiError(
      401,
      'Authentication required'
    );
  }

  const validation =
    browserRefreshSchema.safeParse(req.body);

  if (!validation.success) {
    throw new ApiError(
      400,
      'Invalid browser logout all request'
    );
  }

  const shouldClearCookie = ownsRefreshCookie(req);

  // Revoke all user sessions.
  await authService.logoutAll(
    req.user.id,
    req.authTokenVersion,
    auditRequestId(req)
  );

  // Clear the matching browser session cookie.
  if (shouldClearCookie) {
    clearRefreshCookie(res);
  }

  res.status(200).json({
    success: true,
    message:
      'Logged out from all devices successfully',
  });
}


async browserChangePassword(
  req: Request,
  res: Response
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (
    !req.user ||
    req.authTokenVersion === undefined
  ) {
    throw new ApiError(
      401,
      'Authentication required'
    );
  }

  const result = changePasswordSchema.safeParse(
    req.body
  );

  if (!result.success) {
    throw new ApiError(
      400,
      'Invalid password change request'
    );
  }

  const shouldClearCookie = ownsRefreshCookie(req);

  await authService.changePassword(
    req.user.id,
    result.data,
    req.authTokenVersion,
    auditRequestId(req)
  );

  // Clear the matching browser session cookie.
  if (shouldClearCookie) {
    clearRefreshCookie(res);
  }

  res.status(200).json({
    success: true,
    message:
      'Password changed successfully. Please log in again.',
  });
}


}

export const authController = new AuthController();