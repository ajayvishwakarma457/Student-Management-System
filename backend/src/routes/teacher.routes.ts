import { Router } from 'express';

import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorize.middleware.js';
import { UserRole } from '../constants/roles.js';
import { ApiError } from '../utils/api-error.js';

import { teacherPortalController } from '../modules/teacher-portal/teacher-portal.controller.js';

const router = Router();

router.use(authenticate);
router.use(authorize(UserRole.TEACHER));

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
  teacherPortalController.getDashboard
);

router.get('/profile', teacherPortalController.getProfile);
router.get('/courses', teacherPortalController.getCourses);
router.get('/subjects', teacherPortalController.getSubjects);
router.get('/students', teacherPortalController.getStudents);
router.get('/enrollments', teacherPortalController.getEnrollments);

router.get('/attendance', teacherPortalController.getAttendance);
router.post('/attendance', teacherPortalController.createAttendance);
router.patch('/attendance/:id', teacherPortalController.updateAttendance);

router.get('/exams', teacherPortalController.getExams);
router.post('/exams', teacherPortalController.createExam);
router.patch('/exams/:id', teacherPortalController.updateExam);

router.get('/results', teacherPortalController.getResults);
router.post('/results', teacherPortalController.createResult);
router.patch('/results/:id', teacherPortalController.updateResult);



// Register future ownership-protected routes above this fallback.
router.use((_req, _res, next) => {
  next(new ApiError(404, 'Route not found'));
});

export default router;
