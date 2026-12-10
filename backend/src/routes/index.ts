import { Router } from 'express';

import healthRoutes from '../modules/health/health.routes.js';
import authRoutes from '../modules/auth/auth.routes.js';
import adminRoutes from './admin.routes.js';
import teacherRoutes from './teacher.routes.js';
import studentRoutes from './student.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/api/v1/auth', authRoutes);
router.use('/api/v1/teacher', teacherRoutes);
router.use('/api/v1/student', studentRoutes);

// Keep the broad administrative router last.
router.use('/api/v1', adminRoutes);

export default router;
