import { Router } from 'express';

import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorize.middleware.js';
import { UserRole } from '../constants/roles.js';
import { ApiError } from '../utils/api-error.js';

import { studentPortalController } from '../modules/student-portal/student-portal.controller.js';



const router = Router();

router.use(authenticate);
router.use(authorize(UserRole.STUDENT));

// Role-specific identity endpoint.
router.get('/me', (req, res) => {
  if (!req.user) {
    throw new ApiError(401, 'Authentication required');
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    success: true,
    message: 'User retrieved successfully',
    data: req.user,
  });
});

router.get(
  '/dashboard',
  studentPortalController.getDashboard
);

router.get('/profile', studentPortalController.getProfile);
router.get('/student-profile', studentPortalController.getDetailedProfile);

router.get('/courses', studentPortalController.getCourses);
router.get('/subjects', studentPortalController.getSubjects);
router.get('/enrollments', studentPortalController.getEnrollments);

router.get('/attendance', studentPortalController.getAttendance);
router.get('/attendance/summary', studentPortalController.getAttendanceSummary);

router.get('/exams', studentPortalController.getExams);
router.get('/exams/upcoming', studentPortalController.getUpcomingExams);

router.get('/results', studentPortalController.getResults);
router.get('/report-card', studentPortalController.getReportCard);

// Register future ownership-protected routes above this fallback.
router.use((_req, _res, next) => {
  next(new ApiError(404, 'Route not found'));
});

export default router;
