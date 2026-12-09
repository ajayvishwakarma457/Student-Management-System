import { Router } from 'express';

import healthRoutes from '../modules/health/health.routes.js';
import studentRoutes from '../modules/students/student.routes.js';
import studentProfileRoutes from '../modules/student-profiles/student-profile.routes.js';
import teacherRoutes from '../modules/teachers/teacher.routes.js';
import courseRoutes from '../modules/courses/course.routes.js';
import subjectRoutes from '../modules/subjects/subject.routes.js';
import enrollmentRoutes from '../modules/enrollments/enrollment.routes.js';
import attendanceRoutes from '../modules/attendance/attendance.routes.js';
import examRoutes from '../modules/exams/exam.routes.js';
import resultRoutes from '../modules/results/result.routes.js';
import userRoutes from '../modules/users/user.routes.js';

const router = Router();

router.use('/health', healthRoutes);

router.use('/api/v1/students', studentRoutes);
router.use('/api/v1/student-profiles', studentProfileRoutes);
router.use('/api/v1/teachers', teacherRoutes);
router.use('/api/v1/courses', courseRoutes);
router.use('/api/v1/subjects', subjectRoutes);
router.use('/api/v1/enrollments', enrollmentRoutes);
router.use('/api/v1/attendance', attendanceRoutes);
router.use('/api/v1/exams', examRoutes);
router.use('/api/v1/results', resultRoutes);
router.use('/api/v1/users', userRoutes);

export default router;