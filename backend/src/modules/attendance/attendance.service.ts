import mongoose, { type ClientSession } from 'mongoose';
import { Attendance } from './attendance.model.js';
import { Student } from '../students/student.model.js';
import { Course } from '../courses/course.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { Teacher } from '../teachers/teacher.model.js';
import { TeacherStatus } from '../teachers/teacher.types.js';
import { UserRole } from '../../constants/roles.js';
import type { AuthUser } from '../auth/auth.types.js';
import { ScopeDeniedError } from '../../utils/security-audit.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import { ApiError } from '../../utils/api-error.js';

import { attendanceRepository } from './attendance.repository.js';

import { studentRepository } from '../students/student.repository.js';

import { subjectRepository } from '../subjects/subject.repository.js';



import { Subject } from '../subjects/subject.model.js';

import { StudentStatus } from '../students/student.types.js';

import { CourseStatus } from '../courses/course.types.js';

import { EnrollmentStatus } from '../enrollments/enrollment.types.js';

import type {
  CreateAttendanceInput,
  UpdateAttendanceInput,
  AttendanceQueryInput,
  AttendanceSummaryQueryInput,
} from './attendance.validation.js';

// Convert a timestamp into the institution's calendar date
const getInstitutionDate = (date: Date): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
};

export type AttendanceAuditContext = { actor: AuthUser; requestId: string | null };
type Action = 'ATTENDANCE_CREATED' | 'ATTENDANCE_UPDATED' | 'ATTENDANCE_DELETED';
async function mutate<T>(ctx: AttendanceAuditContext, action: Action, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN && (ctx.actor.role !== UserRole.TEACHER || action === 'ATTENDANCE_DELETED')) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try { return await session.withTransaction(() => work(session)); }
  catch (error) {
    if (!(error instanceof ScopeDeniedError) && error instanceof ApiError && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'ATTENDANCE', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: AttendanceAuditContext, action: Action, id: string, session: ClientSession, changedFields?: ('status' | 'remarks')[]) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'ATTENDANCE', resourceId: id, outcome: 'SUCCESS', severity: action === 'ATTENDANCE_DELETED' ? 'HIGH' : 'INFO', ...(changedFields ? { metadata: { changedFields } } : {}) }, session);
}
async function teacherSubjects(ctx: AttendanceAuditContext, session: ClientSession) {
  const teacher = await Teacher.findOne({ userId: ctx.actor.id, status: TeacherStatus.ACTIVE }).session(session).lean().exec();
  if (!teacher) throw new ApiError(403, 'Active teacher profile required');
  const courses = await Course.find({ teacherId: teacher._id }).select('_id').session(session).lean().exec();
  const subjects = await Subject.find({ courseId: { $in: courses.map(c => c._id) } }).select('_id').session(session).lean().exec();
  return subjects.map(s => s._id);
}

export const attendanceService = {
  // Mark attendance
  async createAttendance(data: CreateAttendanceInput, ctx: AttendanceAuditContext) {
    return mutate(ctx, 'ATTENDANCE_CREATED', null, async session => {
    const {
      studentId,
      subjectId,
      date,
    } = data;

    // 1. Validate student and subject
    if (ctx.actor.role === UserRole.TEACHER) {
      const ids = await teacherSubjects(ctx, session);
      if (!ids.some(id => id.toString() === subjectId.toLowerCase())) throw new ScopeDeniedError();
    }
    const student = await Student.findById(studentId).session(session).lean().exec();
    const subject = await Subject.findById(subjectId).session(session).lean().exec();
    if (ctx.actor.role === UserRole.TEACHER && (!subject || !await Enrollment.exists({ studentId, courseId: subject.courseId, status: EnrollmentStatus.ACTIVE }).session(session))) throw new ScopeDeniedError();

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    if (student.status !== StudentStatus.ACTIVE) {
      throw new ApiError(400, 'Student is inactive');
    }

    if (!subject) {
      throw new ApiError(404, 'Subject not found');
    }

    const courseId = subject.courseId.toString();

    // 2. Validate course and enrollment
    const course = await Course.findById(courseId).session(session).lean().exec();
    const enrollment = await Enrollment.findOne({ studentId, courseId }).session(session).lean().exec();

    if (!course) {
      throw new ApiError(404, 'Course not found');
    }

    if (course.status !== CourseStatus.ACTIVE) {
      throw new ApiError(400, 'Course is inactive');
    }

    if (!enrollment) {
      throw new ApiError(
        400,
        'Student is not enrolled in this course'
      );
    }

    if (enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new ApiError(
        400,
        'Student enrollment is not active'
      );
    }

    // 3. Validate attendance date
    const attendanceDate = date
      .toISOString()
      .slice(0, 10);

    const enrollmentDate = getInstitutionDate(
      enrollment.enrollmentDate
    );

    if (attendanceDate < enrollmentDate) {
      throw new ApiError(
        400,
        'Attendance date cannot precede enrollment date'
      );
    }

    if (attendanceDate > getInstitutionDate(new Date())) {
      throw new ApiError(
        400,
        'Attendance date cannot be in the future'
      );
    }

    // 4. Check duplicate attendance
    const existingAttendance =
      await attendanceRepository.findByStudentSubjectAndDate(
        studentId,
        subjectId,
        date, session
      );

    if (existingAttendance) {
      throw new ApiError(
        409,
        'Attendance already exists for this student, subject and date'
      );
    }

    // 5. Create attendance
    const created = await attendanceRepository.create(data, session);
    await record(ctx, 'ATTENDANCE_CREATED', created._id.toString(), session);
    return created;
    });
  },

  // Get all attendance records
  async getAllAttendance(query: AttendanceQueryInput) {
    return attendanceRepository.findAll(query);
  },

  // Get attendance by ID
  async getAttendanceById(id: string) {
    const attendance =
      await attendanceRepository.findById(id);

    if (!attendance) {
      throw new ApiError(404, 'Attendance not found');
    }

    return attendance;
  },

  // Get student attendance
  async getAttendanceByStudent(
    studentId: string,
    query: AttendanceQueryInput
  ) {
    const student =
      await studentRepository.findById(studentId);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    return attendanceRepository.findByStudentId(
      studentId,
      query
    );
  },

  // Get subject attendance
  async getAttendanceBySubject(
    subjectId: string,
    query: AttendanceQueryInput
  ) {
    const subject =
      await subjectRepository.findById(subjectId);

    if (!subject) {
      throw new ApiError(404, 'Subject not found');
    }

    return attendanceRepository.findBySubjectId(
      subjectId,
      query
    );
  },

  async updateAttendance(id: string, data: UpdateAttendanceInput, ctx: AttendanceAuditContext) {
    return mutate(ctx, 'ATTENDANCE_UPDATED', id, async session => {
      const teacher = ctx.actor.role === UserRole.TEACHER;
      const filter = { _id: id, ...(teacher ? { subjectId: { $in: await teacherSubjects(ctx, session) } } : {}) };
      const existing = await Attendance.findOne(filter).session(session).lean().exec();
      if (!existing) { if (teacher) throw new ScopeDeniedError(); throw new ApiError(404, 'Attendance not found'); }
      const fields = (['status', 'remarks'] as const).filter(key => data[key] !== undefined && data[key] !== existing[key]);
      const changes = Object.fromEntries(fields.map(key => [key, data[key]]));
      const updated = fields.length ? await Attendance.findOneAndUpdate(filter, { $set: changes }, { new: true, runValidators: true, session }).lean().exec() : existing;
      if (!updated) throw new ApiError(409, 'Attendance changed concurrently');
      if (fields.length) await record(ctx, 'ATTENDANCE_UPDATED', id, session, fields);
      if (teacher) return updated;
      const populated = await attendanceRepository.findById(id, session);
      if (!populated) throw new ApiError(409, 'Attendance changed concurrently');
      return populated;
    });
  },
  async deleteAttendance(id: string, ctx: AttendanceAuditContext): Promise<void> {
    await mutate(ctx, 'ATTENDANCE_DELETED', id, async session => {
      const deleted = await attendanceRepository.deleteById(id, session);
      if (!deleted) throw new ApiError(404, 'Attendance not found');
      await record(ctx, 'ATTENDANCE_DELETED', id, session);
    });
  },

  // Get student attendance summary
  async getStudentSummary(
    studentId: string,
    query: AttendanceSummaryQueryInput
  ) {
    const student =
      await studentRepository.findById(studentId);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    if (query.subjectId) {
      const subject =
        await subjectRepository.findById(query.subjectId);

      if (!subject) {
        throw new ApiError(404, 'Subject not found');
      }
    }

    return attendanceRepository.getStudentSummary(
      studentId,
      query
    );
  },
};