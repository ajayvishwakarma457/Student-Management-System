import type { Request, Response } from 'express';
import { ApiError } from '../../utils/api-error.js';
import { studentPortalService } from './student-portal.service.js';
import { studentProfileQuerySchema } from './student-portal.validation.js';

function actor(req: Request) {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  return req.user;
}

function send(res: Response, data: unknown) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ success: true, message: 'Resource retrieved successfully', data });
}

export const studentPortalController = {
  async getProfile(req: Request, res: Response) {
    studentProfileQuerySchema.parse(req.query);
    send(res, await studentPortalService.getProfile(actor(req)));
  },

  async getDetailedProfile(req: Request, res: Response) {
    studentProfileQuerySchema.parse(req.query);
    send(res, await studentPortalService.getDetailedProfile(actor(req)));
  },
};
