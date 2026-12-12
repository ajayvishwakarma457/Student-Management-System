import { Router } from 'express';
import { auditLogController } from './audit-log.controller.js';
// Mounted only under the authenticated ADMIN router.
const router = Router();
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
router.get('/', auditLogController.list);
router.get('/summary', auditLogController.summary);
router.get('/:id', auditLogController.details);
export default router;
