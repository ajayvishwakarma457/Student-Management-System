import '../utils/integration-setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import StudentDashboardPage from '../../src/features/student-portal/pages/StudentDashboardPage';
import StudentCoursesPage from '../../src/features/student-portal/pages/StudentCoursesPage';
import StudentAttendancePage from '../../src/features/student-portal/pages/StudentAttendancePage';
import StudentExamsPage from '../../src/features/student-portal/pages/StudentExamsPage';
import StudentResultsPage from '../../src/features/student-portal/pages/StudentResultsPage';
import StudentProfilePage from '../../src/features/student-portal/pages/StudentProfilePage';
import { studentPortalService as service } from '../../src/features/student-portal/services/student-portal.service';
import { studentRepository } from '../../src/mocks/student.repository';
import { enrollmentRepository } from '../../src/mocks/enrollment.repository';
import { attendanceRepository } from '../../src/mocks/attendance.repository';
import { examRepository } from '../../src/mocks/exam.repository';
import { resultRepository } from '../../src/mocks/result.repository';

type Attendance = (typeof attendanceRepository.records)[number];
type Exam = (typeof examRepository.exams)[number];
type Result = (typeof resultRepository.results)[number];
// Minimal synthetic fixtures for the fields consumed by the portal service.
function attendance(id: string, status: Attendance['status'], overrides: Partial<Attendance> = {}) {
    attendanceRepository.records.push({ id, status, studentId: 'ST001', enrollmentId: 'EN001', subjectId: 'SB001', date: '2026-12-02', ...overrides } as Attendance);
}
function exam(id: string, overrides: Partial<Exam> = {}) {
    examRepository.exams.push({ id, name: `Exam ${id}`, courseId: 'CR001', subjectId: 'SB001', examDate: '2035-01-02', startTime: '10:00', status: 'SCHEDULED', ...overrides } as Exam);
}
function result(id: string, examId: string, overrides: Partial<Result> = {}) {
    resultRepository.results.push({ id, examId, studentId: 'ST001', enrollmentId: 'EN001', marksObtained: 80, totalMarks: 100, percentage: 80, grade: 'A', status: 'PASS', ...overrides } as Result);
}

describe('Student portal UI and service', () => {
    beforeEach(async () => { await loginAs('STUDENT'); });
    it.each([
        [StudentDashboardPage, 'Welcome, Rahul Sharma'],
        [StudentCoursesPage, 'My Courses'],
        [StudentAttendancePage, 'My Attendance'],
        [StudentExamsPage, 'My Examinations'],
        [StudentProfilePage, 'My Profile'],
    ] as const)('renders portal page %#', async (Page, title) => {
        renderWithProviders(<Page />);
        expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    });
    it('renders results controls', async () => {
        renderWithProviders(<StudentResultsPage />);
        expect(await screen.findByRole('button', { name: 'My Report Card' })).toBeInTheDocument();
    });
    it('shows only enrolled courses in the UI', async () => {
        renderWithProviders(<StudentCoursesPage />);
        expect(await screen.findByText('Computer Science')).toBeInTheDocument();
        expect(screen.getByText('Web Development')).toBeInTheDocument();
        expect(screen.queryByText('Mathematics')).not.toBeInTheDocument();
    });
    it('returns dashboard identity and counts', async () => {
        expect(await service.getDashboard()).toMatchObject({ studentId: 'ST001', studentName: 'Rahul Sharma', statistics: { totalCourses: 2, totalSubjects: 4 } });
    });
    it('returns only own enrollment rows', async () => {
        expect((await service.getResources('courses')).map(x => x.id)).toEqual(['EN001', 'EN002']);
    });
    it('retains historical course rows but excludes them from active counts', async () => {
        enrollmentRepository.enrollments[0].status = 'CANCELLED';
        expect(await service.getResources('courses')).toHaveLength(2);
        expect((await service.getDashboard()).statistics.totalCourses).toBe(1);
    });
    it('handles no enrollments', async () => {
        enrollmentRepository.enrollments.splice(0);
        expect(await service.getResources('courses')).toEqual([]);
        expect((await service.getDashboard()).statistics.totalSubjects).toBe(0);
    });
    it('returns basic profile and authenticated email', async () => {
        expect(await service.getProfile()).toEqual({ id: 'ST001', name: 'Rahul Sharma', rollNumber: 'ROLL001', email: 'student@example.com', status: 'ACTIVE' });
    });
    it('rejects inactive student', async () => {
        studentRepository.students[0].status = 'INACTIVE';
        await expect(service.getDashboard()).rejects.toThrow('No active student profile linked to this account.');
    });
    it('rejects missing student', async () => {
        studentRepository.students.splice(0, 1);
        await expect(service.getProfile()).rejects.toThrow('No active student profile linked to this account.');
    });
    it('isolates attendance and rejects mismatched relationships', async () => {
        attendance('A1', 'PRESENT');
        attendance('A2', 'PRESENT', { studentId: 'ST002', enrollmentId: 'EN003' });
        attendance('A3', 'PRESENT', { enrollmentId: 'EN002' });
        expect((await service.getResources('attendance')).map(x => x.id)).toEqual(['A1']);
    });
    it('counts present and late, excluding excused', async () => {
        attendance('A1', 'PRESENT'); attendance('A2', 'LATE'); attendance('A3', 'ABSENT'); attendance('A4', 'EXCUSED');
        expect((await service.getDashboard()).statistics).toMatchObject({ totalAttendance: 4, attendancePercentage: 66.67 });
    });
    it('returns null for excused-only attendance', async () => {
        attendance('A1', 'EXCUSED');
        expect((await service.getDashboard()).statistics.attendancePercentage).toBeNull();
    });
    it('filters cancelled, unrelated and pre-enrollment exams', async () => {
        exam('E1'); exam('E2', { status: 'CANCELLED' }); exam('E3', { courseId: 'CR003' }); exam('E4', { examDate: '2026-11-30' });
        expect((await service.getResources('exams')).map(x => x.id)).toEqual(['E1']);
        expect((await service.getDashboard()).statistics.upcomingExams).toBe(1);
    });
    it('isolates results by student and enrollment relationship', async () => {
        exam('E1', { status: 'COMPLETED' });
        result('R1', 'E1'); result('R2', 'E1', { studentId: 'ST002', enrollmentId: 'EN003' }); result('R3', 'E1', { enrollmentId: 'EN002' }); result('R4', 'missing');
        expect((await service.getResources('results')).map(x => x.id)).toEqual(['R1']);
        expect((await service.getReportCard()).items.map(x => x.id)).toEqual(['R1']);
    });
    it('calculates weighted report card and dashboard percentage', async () => {
        exam('E1', { status: 'COMPLETED' }); exam('E2', { status: 'COMPLETED' });
        result('R1', 'E1'); result('R2', 'E2', { totalMarks: 50, marksObtained: 10, percentage: 20, grade: 'F', status: 'FAIL' });
        expect(await service.getReportCard()).toMatchObject({ totalMarks: 150, marksObtained: 90, percentage: 60, passedExams: 1, failedExams: 1, status: 'FAIL' });
        expect((await service.getDashboard()).statistics.overallPercentage).toBe(60);
    });
    it('returns PASS when all results pass', async () => {
        exam('E1', { status: 'COMPLETED' }); result('R1', 'E1');
        expect(await service.getReportCard()).toMatchObject({ status: 'PASS', percentage: 80 });
    });
    it('handles empty attendance and results', async () => {
        expect(await service.getReportCard()).toMatchObject({ items: [], percentage: null, status: 'PENDING' });
        expect((await service.getDashboard()).statistics).toMatchObject({ attendancePercentage: null, overallPercentage: null });
    });
    it('returns independent resource snapshots', async () => {
        const rows = await service.getResources('courses'); rows[0].name = 'Changed';
        expect((await service.getResources('courses'))[0].name).toBe('Computer Science');
    });
});

describe('Student portal access control', () => {
    it.each(['ADMIN', 'TEACHER'] as const)('rejects %s across service methods', async role => {
        await loginAs(role);
        await expect(service.getDashboard()).rejects.toThrow('Student access required.');
        await expect(service.getResources('courses')).rejects.toThrow('Student access required.');
        await expect(service.getProfile()).rejects.toThrow('Student access required.');
        await expect(service.getReportCard()).rejects.toThrow('Student access required.');
    });
    it('rejects unauthenticated access', async () => {
        await expect(service.getDashboard()).rejects.toThrow('Student access required.');
    });
});
