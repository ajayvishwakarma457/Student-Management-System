import { z } from 'zod';

// Admin Dashboard does not accept query parameters
export const dashboardQuerySchema = z.strictObject({});

// Dashboard query input type
export type DashboardQueryInput = z.infer<
  typeof dashboardQuerySchema
>;