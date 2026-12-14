import '../utils/integration-setup';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import AttendanceListPage from '../../src/features/attendance/pages/AttendanceListPage';
import { attendanceService as service } from '../../src/features/attendance/services/attendance.service';
import { getAttendanceToday } from '../../src/features/attendance/schemas/attendance.schema';
import { attendanceRepository as db } from '../../src/mocks/attendance.repository';
import { studentRepository } from '../../src/mocks/student.repository';
import { academicRepository } from '../../src/mocks/academic.repository';
import { enrollmentRepository } from '../../src/mocks/enrollment.repository';
import type { AttendanceStatus } from '../../src/features/attendance/types/attendance.types';

const seed = structuredClone(db.records);
const filters = { courseId: 'CR001', subjectId: 'SB001', date: '2026-12-01' };
const record = (studentId = 'ST001', status: AttendanceStatus = 'PRESENT', remarks = '') =>
  ({ studentId, status, remarks });
const save = (...records: ReturnType<typeof record>[]) =>
  service.saveBulkAttendance({ ...filters, records });

async function openSession() {
  const user = userEvent.setup();
  renderWithProviders(<AttendanceListPage />);
  await screen.findByText('Attendance Management');
  await user.selectOptions(screen.getByLabelText('Course'), 'CR001');
  await user.selectOptions(screen.getByLabelText('Subject'), 'SB001');
  fireEvent.change(screen.getByLabelText('Attendance Date'), { target: { value: filters.date } });
  await user.click(screen.getByRole('button', { name: 'Load Students' }));
  await screen.findByLabelText('Attendance for Rahul Sharma');
  return user;
}

describe('Attendance management integration', () => {
  beforeEach(async () => {
    db.records = [];
    await loginAs('ADMIN');
  });
  afterEach(() => {
    db.records = structuredClone(seed);
    vi.restoreAllMocks();
  });

  it('renders options and requires a selection', async () => {
    renderWithProviders(<AttendanceListPage />);
    expect(await screen.findByText('Attendance Management')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load Students' })).toBeDisabled();
  });
  it('loads eligible students', async () => {
    await openSession();
    expect(screen.getByText('Rahul Sharma')).toBeInTheDocument();
    expect(screen.getByText('Priya Patel')).toBeInTheDocument();
    expect(screen.queryByText('Amit Verma')).not.toBeInTheDocument();
  });
  it('saves one student and refreshes the displayed record', async () => {
    const user = await openSession();
    await user.selectOptions(screen.getByLabelText('Attendance for Rahul Sharma'), 'LATE');
    await user.type(screen.getByLabelText('Remarks for Rahul Sharma'), 'Arrived late');
    await user.click(screen.getByRole('button', { name: 'Save Attendance' }));
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
      expect(screen.getByLabelText('Attendance for Rahul Sharma')).toHaveValue('LATE');
      expect(db.records).toHaveLength(1);
      expect(db.records[0]).toMatchObject({ studentId: 'ST001', status: 'LATE', remarks: 'Arrived late' });
    });
  });
  it('marks and saves all students present', async () => {
    const user = await openSession();
    await user.click(screen.getByRole('button', { name: 'Mark All Present' }));
    await user.click(screen.getByRole('button', { name: 'Save Attendance' }));
    await waitFor(() => expect(screen.getAllByText('Saved')).toHaveLength(2));
    expect(db.records.map(r => r.status)).toEqual(['PRESENT', 'PRESENT']);
  });
  it('resets unsaved changes', async () => {
    const user = await openSession();
    await user.click(screen.getByRole('button', { name: 'Mark All Absent' }));
    await user.click(screen.getByRole('button', { name: 'Reset Changes' }));
    expect(screen.getByLabelText('Attendance for Rahul Sharma')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Save Attendance' })).toBeDisabled();
    expect(db.records).toHaveLength(0);
  });
  it('requires status when remarks are changed', async () => {
    const user = await openSession();
    await user.type(screen.getByLabelText('Remarks for Rahul Sharma'), 'Note');
    expect(screen.getByRole('button', { name: 'Save Attendance' })).toBeDisabled();
    expect(screen.getByText(/Select an attendance status for every/)).toBeInTheDocument();
  });
  it('searches loaded students', async () => {
    const user = await openSession();
    await user.type(screen.getByLabelText('Search students'), 'ROLL001');
    expect(screen.getByText('Rahul Sharma')).toBeInTheDocument();
    expect(screen.queryByText('Priya Patel')).not.toBeInTheDocument();
  });
  it('discards a session after confirmation', async () => {
    const user = await openSession();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Change Selection' }));
    expect(screen.queryByLabelText('Attendance for Rahul Sharma')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Course')).toBeEnabled();
  });
  it('retains a session when confirmation is cancelled', async () => {
    const user = await openSession();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(screen.getByRole('button', { name: 'Change Selection' }));
    expect(screen.getByLabelText('Attendance for Rahul Sharma')).toBeInTheDocument();
  });
  it('shows a session loading error', async () => {
    vi.spyOn(service, 'getAttendance').mockRejectedValue(new Error('Test failure'));
    const user = userEvent.setup();
    renderWithProviders(<AttendanceListPage />);
    await screen.findByText('Attendance Management');
    await user.selectOptions(screen.getByLabelText('Course'), 'CR001');
    await user.selectOptions(screen.getByLabelText('Subject'), 'SB001');
    await user.click(screen.getByRole('button', { name: 'Load Students' }));
    expect(await screen.findByText('Attendance unavailable')).toBeInTheDocument();
  });
  it('returns course and subject options', async () => {
    const options = await service.getOptions();
    expect(options.courses).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'CR001' })]));
    expect(options.subjects).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'SB001', courseId: 'CR001' })]));
  });
  it('updates an existing record without duplication', async () => {
    const [first] = await save(record());
    const [second] = await save(record('ST001', 'ABSENT'));
    expect(second.id).toBe(first.id);
    expect(db.records).toHaveLength(1);
    expect(second.status).toBe('ABSENT');
  });
  it.each(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const)('accepts %s status', async status => {
    const [saved] = await save(record('ST001', status));
    expect(saved.status).toBe(status);
  });
  it('rejects duplicate students in one batch', async () => {
    await expect(save(record(), record())).rejects.toThrow('Duplicate student record.');
    expect(db.records).toHaveLength(0);
  });
  it('rejects an empty batch', async () => {
    await expect(save()).rejects.toThrow('Select at least one student.');
  });
  it('rejects future dates', async () => {
    const future = new Date(getAttendanceToday() + 'T00:00:00Z');
    future.setUTCDate(future.getUTCDate() + 1);
    await expect(service.saveBulkAttendance({ ...filters, date: future.toISOString().slice(0, 10), records: [record()] }))
      .rejects.toThrow('Attendance date cannot be in the future.');
  });
  it('rejects a missing student', async () => {
    await expect(save(record('missing'))).rejects.toMatchObject({ statusCode: 404 });
  });
  it('rejects a missing subject', async () => {
    await expect(service.getAttendance({ ...filters, subjectId: 'missing' })).rejects.toMatchObject({ statusCode: 404 });
  });
  it('rejects a mismatched course and subject', async () => {
    await expect(service.getAttendance({ ...filters, subjectId: 'SB003' })).rejects.toMatchObject({ statusCode: 409 });
  });
  it('rejects an inactive student with an active enrollment', async () => {
    studentRepository.students.find(s => s.id === 'ST001')!.status = 'INACTIVE';
    await expect(save(record())).rejects.toMatchObject({ statusCode: 409 });
  });
  it('rejects an inactive subject', async () => {
    academicRepository.subjects.find(s => s.id === 'SB001')!.status = 'INACTIVE';
    await expect(save(record())).rejects.toMatchObject({ statusCode: 409 });
  });
  it('rejects an inactive course', async () => {
    academicRepository.courses.find(c => c.id === 'CR001')!.status = 'INACTIVE';
    await expect(save(record())).rejects.toMatchObject({ statusCode: 409 });
  });
  it('rejects a student without active enrollment', async () => {
    enrollmentRepository.enrollments.find(e => e.id === 'EN001')!.status = 'CANCELLED';
    await expect(save(record())).rejects.toMatchObject({ statusCode: 409 });
  });
  it('rejects attendance before enrollment', async () => {
    await expect(service.saveBulkAttendance({ ...filters, date: '2026-11-30', records: [record()] }))
      .rejects.toMatchObject({ statusCode: 409 });
  });
  it('rolls back the whole batch if a later student fails', async () => {
    await save(record());
    const before = structuredClone(db.records);
    await expect(save(record('ST001', 'ABSENT'), record('ST002'), record('missing'))).rejects.toThrow();
    expect(db.records).toEqual(before);
  });
  it('allows corrections to existing records after student deactivation', async () => {
    await save(record());
    studentRepository.students.find(s => s.id === 'ST001')!.status = 'INACTIVE';
    await save(record('ST001', 'EXCUSED'));
    expect(db.records[0].status).toBe('EXCUSED');
    expect(await service.getAttendance(filters)).toEqual(expect.arrayContaining([expect.objectContaining({ studentId: 'ST001', editable: true })]));
  });
  it('calculates reports excluding excused and counting late', async () => {
    for (const [date, status] of [['2026-12-01', 'PRESENT'], ['2026-12-02', 'LATE'], ['2026-12-03', 'ABSENT'], ['2026-12-04', 'EXCUSED']] as const) {
      await service.saveBulkAttendance({ ...filters, date, records: [record('ST001', status)] });
    }
    expect(await service.getStudentReport('ST001', 'SB001')).toMatchObject({ total: 4, marked: 4, present: 1, late: 1, absent: 1, excused: 1, percentage: 66.67 });
  });
  it('returns null percentage for an empty report', async () => {
    expect(await service.getStudentReport('ST001')).toMatchObject({ total: 0, percentage: null });
  });
  it.each(['TEACHER', 'STUDENT'] as const)('denies %s access', async role => {
    await loginAs(role);
    await expect(service.getOptions()).rejects.toMatchObject({ statusCode: 403 });
    await expect(save(record())).rejects.toMatchObject({ statusCode: 403 });
  });
});
