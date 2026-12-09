import type {
  Request,
  Response,
  NextFunction,
} from 'express';

import { UserRole } from '../constants/roles.js';
import { ApiError } from '../utils/api-error.js';

export const authorize = (...allowedRoles: UserRole[]) => {
  return (
    req: Request,
    _res: Response,
    next: NextFunction
  ): void => {
    // 1. Check whether user is authenticated
    if (!req.user) {
      throw new ApiError(401, 'Authentication required');
    }

    // 2. Check whether user has permission
    if (!allowedRoles.includes(req.user.role)) {
      throw new ApiError(
        403,
        'You do not have permission to access this resource'
      );
    }

    // 3. Continue to the controller
    next();
  };
};