import { Router } from 'express';

import studentRoutes from '../modules/students/student.routes.js';
import studentProfileRoutes from '../modules/student-profiles/student-profile.routes.js';
import teacherRoutes from '../modules/teachers/teacher.routes.js';
import courseRoutes from '../modules/courses/course.routes.js';
import subjectRoutes from '../modules/subjects/subject.routes.js';
import enrollmentRoutes from '../modules/enrollments/enrollment.routes.js';
import attendanceRoutes from '../modules/attendance/attendance.routes.js';
import examRoutes from '../modules/exams/exam.routes.js';
import resultRoutes from '../modules/results/result.routes.js';
import auditLogRoutes from '../modules/audit-logs/audit-log.routes.js';
import userRoutes from '../modules/users/user.routes.js';
import dashboardRoutes from '../modules/dashboard/dashboard.routes.js';

import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorize.middleware.js';
import { UserRole } from '../constants/roles.js';

// Protected administrative routes
const adminRouter = Router();

adminRouter.use(authenticate);
adminRouter.use(authorize(UserRole.ADMIN));

// Dashboard
adminRouter.use('/dashboard', dashboardRoutes);

// Existing administrative routes
adminRouter.use('/students', studentRoutes);
adminRouter.use('/student-profiles', studentProfileRoutes);
adminRouter.use('/teachers', teacherRoutes);
adminRouter.use('/courses', courseRoutes);
adminRouter.use('/subjects', subjectRoutes);
adminRouter.use('/enrollments', enrollmentRoutes);
adminRouter.use('/attendance', attendanceRoutes);
adminRouter.use('/exams', examRoutes);
adminRouter.use('/results', resultRoutes);
adminRouter.use('/users', userRoutes);
adminRouter.use('/audit-logs', auditLogRoutes);

export default adminRouter;