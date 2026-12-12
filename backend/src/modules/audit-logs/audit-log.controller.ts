import { z } from 'zod';
import type { RequestHandler } from 'express';
import { ApiResponse } from '../../utils/api-response.js';
import { auditLogService } from './audit-log.service.js';
import { auditListSchema, auditSummarySchema, auditIdSchema } from './audit-log.validation.js';
export const auditLogController = {
  list: (async (req, res) => {
    const data = await auditLogService.getLogs(auditListSchema.parse(req.query));
    res.status(200).json(new ApiResponse(200, data, 'Audit logs retrieved successfully'));
  }) satisfies RequestHandler,
  summary: (async (req, res) => {
    const data = await auditLogService.getSummary(auditSummarySchema.parse(req.query));
    res.status(200).json(new ApiResponse(200, data, 'Audit summary retrieved successfully'));
  }) satisfies RequestHandler,
  details: (async (req, res) => {
    z.object({}).strict().parse(req.query);
    const { id } = auditIdSchema.parse(req.params);
    const data = await auditLogService.getLog(id);
    res.status(200).json(new ApiResponse(200, data, 'Audit record retrieved successfully'));
  }) satisfies RequestHandler,
};
