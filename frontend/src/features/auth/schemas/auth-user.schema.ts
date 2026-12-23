import { z } from 'zod';

import { ROLES } from '../../../constants/roles';
import type { AuthUser } from '../../../types/auth.types';

// ==========================================
// Authenticated User Validation Schema
// ==========================================

export const authUserSchema = z.object({
  id: z.string().trim().min(1),

  name: z.string().trim().min(1),

  email: z.email(),

  role: z.enum(ROLES),
});

// ==========================================
// Runtime User Validation
// ==========================================

export function parseAuthUser(
  value: unknown
): AuthUser {
  const result = authUserSchema.safeParse(value);

  if (!result.success) {
    throw new Error(
      'Invalid authenticated user response.'
    );
  }

  return result.data;
}