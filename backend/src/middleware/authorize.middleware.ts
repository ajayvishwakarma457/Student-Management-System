import { auditRejection } from '../utils/security-audit.js';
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
      auditRejection(req, { action: 'UNAUTHORIZED_ACCESS', resourceType: 'API', severity: 'WARNING', reasonCode: 'MISSING_TOKEN' });
      throw new ApiError(401, 'Authentication required');
    }

    // 2. Check whether user has permission
    if (!allowedRoles.includes(req.user.role)) {
      auditRejection(req, { action: 'FORBIDDEN_ACCESS', resourceType: 'API', severity: 'WARNING', reasonCode: 'ROLE_DENIED' });
      throw new ApiError(
        403,
        'You do not have permission to access this resource'
      );
    }

    // 3. Continue to the controller
    next();
  };
};