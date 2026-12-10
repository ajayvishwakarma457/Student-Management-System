import { auditRejection } from '../utils/security-audit.js';
import type {
  Request,
  Response,
  NextFunction,
} from 'express';

import { User } from '../modules/users/user.model.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { ApiError } from '../utils/api-error.js';

import type { AuthUser } from '../modules/auth/auth.types.js';

// Extend Express Request
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      authTokenVersion?: number;
    }
  }
}

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authorization = req.headers.authorization;

  // 1. Check authorization header
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!match?.[1]) {
    auditRejection(req, { action: 'UNAUTHORIZED_ACCESS', resourceType: 'AUTH', severity: 'WARNING', reasonCode: 'MISSING_TOKEN' });
    throw new ApiError(401, 'Access token is required');
  }

  const token = match[1];

  // 2. Verify access token
  let payload: ReturnType<typeof verifyAccessToken>;

  try {
    payload = verifyAccessToken(token);
  } catch {
    auditRejection(req, { action: 'INVALID_ACCESS_TOKEN', resourceType: 'AUTH', severity: 'WARNING', reasonCode: 'INVALID_TOKEN' });
    throw new ApiError(401, 'Invalid or expired access token');
  }

  // 3. Find authenticated user
  const user = await User.findById(payload.sub)
    .select('_id name email role isActive +tokenVersion')
    .lean()
    .exec();

  if (!user) {
    auditRejection(req, { action: 'UNAUTHORIZED_ACCESS', resourceType: 'AUTH', severity: 'WARNING', reasonCode: 'INVALID_TOKEN' });
    throw new ApiError(401, 'User no longer exists');
  }

  // 4. Check account status
  if (!user.isActive) {
    auditRejection(req, { action: 'UNAUTHORIZED_ACCESS', resourceType: 'AUTH', severity: 'WARNING', reasonCode: 'INACTIVE_ACCOUNT' });
    throw new ApiError(403, 'Account is inactive');
  }

  if (payload.tokenVersion !== user.tokenVersion) {
    auditRejection(req, { action: 'UNAUTHORIZED_ACCESS', resourceType: 'AUTH', severity: 'WARNING', reasonCode: 'SESSION_INVALIDATED' });
    throw new ApiError(401, 'Session has been invalidated');
  }

  // 5. Attach authenticated user to request
  req.user = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };

  req.authTokenVersion = payload.tokenVersion;

  // 6. Continue to the next middleware
  next();
};