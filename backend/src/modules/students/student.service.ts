import mongoose, { type ClientSession } from 'mongoose';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import type { AuthUser } from '../auth/auth.types.js';

import { studentRepository } from './student.repository.js';

import { ApiError } from '../../utils/api-error.js';

import { User } from '../users/user.model.js';
import { UserRole } from '../../constants/roles.js';

import { StudentProfile } from '../student-profiles/student-profile.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { Attendance } from '../attendance/attendance.model.js';
import { Result } from '../results/result.model.js';

import type {
  CreateStudentInput,
  UpdateStudentInput,
  StudentQueryInput,
} from './student.validation.js';

export type StudentAuditContext = { actor: AuthUser; requestId: string | null };
const fields = ['firstName', 'lastName', 'email', 'phone', 'admissionDate', 'status'] as const;
type StudentAction = 'STUDENT_CREATED' | 'STUDENT_UPDATED' | 'STUDENT_DELETED';
async function mutate<T>(ctx: StudentAuditContext, action: StudentAction, id: string | null, work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (ctx.actor.role !== UserRole.ADMIN) throw new ApiError(403, 'Access denied');
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (error) {
    if (error instanceof ApiError && [400, 404, 409].includes(error.statusCode)) {
      await auditLogService.recordBestEffort({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'STUDENT', resourceId: id, outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'OPERATION_REJECTED' });
    }
    throw error;
  } finally { await session.endSession(); }
}
async function record(ctx: StudentAuditContext, action: StudentAction, id: string, session: ClientSession, metadata?: AuditEventInput['metadata']) {
  await auditLogService.record({ actorId: ctx.actor.id, actorRole: ctx.actor.role, requestId: ctx.requestId, action, resourceType: 'STUDENT', resourceId: id, outcome: 'SUCCESS', severity: action === 'STUDENT_DELETED' ? 'HIGH' : 'INFO', ...(metadata ? { metadata } : {}) }, session);
}

export const studentService = {
  // Create student
  async createStudent(data: CreateStudentInput, ctx: StudentAuditContext) {
    return mutate(ctx, 'STUDENT_CREATED', null, async session => {
    const existingEmail = await studentRepository.findByEmail(data.email, session);
    const existingCode = await studentRepository.findByStudentCode(data.studentCode, session);

    // Check duplicate email
    if (existingEmail) {
      throw new ApiError(
        409,
        'Student email already exists'
      );
    }

    // Check duplicate student code
    if (existingCode) {
      throw new ApiError(
        409,
        'Student code already exists'
      );
    }

    // Validate optional user account
    if (data.userId) {
      const user = await User.findById(data.userId)
        .session(session)
        .select('role isActive')
        .lean()
        .exec();

      if (!user) {
        throw new ApiError(404, 'User not found');
      }

      if (user.role !== UserRole.STUDENT) {
        throw new ApiError(
          400,
          'User must have STUDENT role'
        );
      }

      if (!user.isActive) {
        throw new ApiError(
          400,
          'User account is inactive'
        );
      }

      const linkedStudent =
        await studentRepository.findByUserId(
          data.userId, session
        );

      if (linkedStudent) {
        throw new ApiError(
          409,
          'User is already linked to another student'
        );
      }
    }

    const created = await studentRepository.create(data, session);
    await record(ctx, 'STUDENT_CREATED', created._id.toString(), session);
    return created;
    });
  },

  // Get all students
  async getAllStudents(query: StudentQueryInput) {
    return studentRepository.findAll(query);
  },

  // Get student by ID
  async getStudentById(id: string) {
    const student =
      await studentRepository.findById(id);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    return student;
  },

  // Update student
  async updateStudent(
    id: string,
    data: UpdateStudentInput,
    ctx: StudentAuditContext
  ) {
    return mutate(ctx, 'STUDENT_UPDATED', id, async session => {
    const student =
      await studentRepository.findById(id, session);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    // Check duplicate email when email changes
    if (data.email && data.email !== student.email) {
      const existingStudent =
        await studentRepository.findByEmail(
          data.email, session
        );

      if (
        existingStudent &&
        existingStudent._id.toString() !== student._id.toString()
      ) {
        throw new ApiError(
          409,
          'Student email already exists'
        );
      }
    }

    const changedFields = fields.filter(field => {
      const value = data[field];
      if (value === undefined) return false;
      const previous = student[field];
      return value instanceof Date ? !(previous instanceof Date) || value.getTime() !== previous.getTime() : value !== previous;
    });
    if (!changedFields.length) return student;
    const updatedStudent = await studentRepository.updateById(id, data, session);

    if (!updatedStudent) {
      throw new ApiError(404, 'Student not found');
    }

    await record(ctx, 'STUDENT_UPDATED', updatedStudent._id.toString(), session, { changedFields });
    return updatedStudent;
    });
  },

  // Delete student
  async deleteStudent(id: string, ctx: StudentAuditContext) {
    return mutate(ctx, 'STUDENT_DELETED', id, async session => {
    const student =
      await studentRepository.findById(id, session);

    if (!student) {
      throw new ApiError(404, 'Student not found');
    }

    // Check dependent records
    const profile = await StudentProfile.exists({ studentId: id }).session(session);
    const enrollment = await Enrollment.exists({ studentId: id }).session(session);
    const attendance = await Attendance.exists({ studentId: id }).session(session);
    const result = await Result.exists({ studentId: id }).session(session);

    if (profile || enrollment || attendance || result) {
      throw new ApiError(
        409,
        'Cannot delete student with dependent records'
      );
    }

    const deletedStudent =
      await studentRepository.deleteById(id, session);

    if (!deletedStudent) {
      throw new ApiError(404, 'Student not found');
    }

    await record(ctx, 'STUDENT_DELETED', deletedStudent._id.toString(), session);
    return deletedStudent;
    });
  },
};
