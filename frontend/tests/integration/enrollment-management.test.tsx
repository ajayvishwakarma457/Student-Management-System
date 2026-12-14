import '../utils/integration-setup';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { screen, within, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import Page from '../../src/features/enrollments/pages/EnrollmentListPage';
import { enrollmentService as service } from '../../src/features/enrollments/services/enrollment.service';
import { enrollmentRepository as db } from '../../src/mocks/enrollment.repository';
import { academicRepository } from '../../src/mocks/academic.repository';
import { attendanceRepository } from '../../src/mocks/attendance.repository';
import { resultRepository } from '../../src/mocks/result.repository';
import { getToday } from '../../src/features/enrollments/schemas/enrollment.schema';
vi.mock('../../src/config/env', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/config/env')>();
  return { ...original, env: { ...original.env, IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: true, ENABLE_DEBUG: false } };
});
const seed = structuredClone(db.enrollments);
const courses = structuredClone(academicRepository.courses);
const attendance = structuredClone(attendanceRepository.records);
const results = structuredClone(resultRepository.results);
const filters = { search: '', studentId: '', courseId: '', status: 'ALL' as const, page: 1, limit: 10 };
const input = { studentId: 'ST002', courseId: 'CR003', enrollmentDate: '2026-12-01', notes: 'Integration test' };
function reset() {
  db.enrollments = structuredClone(seed);
  academicRepository.courses = structuredClone(courses);
  attendanceRepository.records = structuredClone(attendance);
  resultRepository.results = structuredClone(results);
}
beforeEach(async () => { reset(); await loginAs('ADMIN'); });
afterEach(() => { cleanup(); reset(); });
const open = () => renderWithProviders(<Page />);
const button = (name: string) => screen.getByRole('button', { name });
async function row(student: string, course: string) {
  await screen.findAllByText(student);
  const match = screen.getAllByRole('row').find(r => within(r).queryByText(student) && within(r).queryByText(course));
  if (!match) throw new Error('Enrollment row not found');
  return within(match);
}
describe('Enrollment management integration', () => {
  it('renders seed records', async () => { open(); expect(await screen.findByText('Enrollment Management')).toBeInTheDocument(); expect(await screen.findByText('Priya Patel')).toBeInTheDocument(); expect(await screen.findAllByText('Rahul Sharma')).toHaveLength(2); });
  it('creates enrollment through form and refreshes list', async () => {
    const user = userEvent.setup(); open(); await screen.findByText('Priya Patel'); await user.click(button('Enroll Student'));
    await user.selectOptions(await screen.findByLabelText('Select Student'), input.studentId);
    await user.selectOptions(screen.getByLabelText('Select Course'), input.courseId);
    await user.type(screen.getByLabelText('Notes'), input.notes);
    await user.click(button('Create Enrollment'));
    await screen.findByText('Enrollment Details'); await user.click(button('Back'));
    expect((await row('Priya Patel', 'Mathematics')).getByText('ACTIVE')).toBeInTheDocument();
  });
  it('validates empty form', async () => { const user = userEvent.setup(); open(); await screen.findByText('Priya Patel'); await user.click(button('Enroll Student')); await user.click(await screen.findByRole('button', { name: 'Create Enrollment' })); expect(await screen.findByText('Select a student.')).toBeInTheDocument(); expect(screen.getByText('Select a course.')).toBeInTheDocument(); expect(db.enrollments).toHaveLength(seed.length); });
  it('rejects duplicate enrollment', async () => { await expect(service.createEnrollment({ ...input, studentId: 'ST001', courseId: 'CR001' })).rejects.toMatchObject({ statusCode: 409 }); });
  it('rejects inactive student', async () => { await expect(service.createEnrollment({ ...input, studentId: 'ST003' })).rejects.toMatchObject({ statusCode: 409 }); });
  it('rejects inactive course', async () => { academicRepository.courses.find(c => c.id === 'CR003')!.status = 'INACTIVE'; await expect(service.createEnrollment(input)).rejects.toMatchObject({ statusCode: 409 }); });
  it.each([{ studentId: 'missing' }, { courseId: 'missing' }])('rejects missing reference %o', async patch => { await expect(service.createEnrollment({ ...input, ...patch })).rejects.toMatchObject({ statusCode: 404 }); });
  it('rejects future dates', async () => { const tomorrow = new Date(`${getToday()}T00:00:00Z`); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1); await expect(service.createEnrollment({ ...input, enrollmentDate: tomorrow.toISOString().slice(0, 10) })).rejects.toThrow('Enrollment date cannot be in the future.'); });
  it('updates notes through form', async () => { const user = userEvent.setup(); open(); await user.click((await row('Priya Patel', 'Computer Science')).getByRole('button', { name: 'Edit enrollment' })); const notes = await screen.findByLabelText('Notes'); await user.clear(notes); await user.type(notes, 'Updated notes'); await user.click(button('Update Enrollment')); await screen.findByText('Enrollment Details'); expect((await service.getEnrollment('EN003')).notes).toBe('Updated notes'); });
  it('preserves immutable references', async () => { const patch = { ...input, studentId: 'ST002', courseId: 'CR003' }; const updated = await service.updateEnrollment('EN001', patch); expect(updated).toMatchObject({ studentId: 'ST001', courseId: 'CR001' }); });
  it('views details', async () => { const user = userEvent.setup(); open(); await user.click((await row('Priya Patel', 'Computer Science')).getByRole('button', { name: 'View enrollment' })); expect(await screen.findByText('Enrollment Details')).toBeInTheDocument(); });
  it.each(['COMPLETED', 'CANCELLED'] as const)('transitions to %s', async status => { const user = userEvent.setup(); open(); await user.click((await row('Priya Patel', 'Computer Science')).getByRole('button', { name: status === 'COMPLETED' ? 'Complete' : 'Cancel' })); await user.click(button('Confirm')); await waitFor(() => expect(within(screen.getAllByRole('row').find(r => within(r).queryByText('Priya Patel'))!).getByText(status)).toBeInTheDocument()); expect((await service.getEnrollment('EN003')).status).toBe(status); });
  it('rejects invalid transitions and terminal edits', async () => { await expect(service.updateStatus('EN001', 'ACTIVE')).rejects.toMatchObject({ statusCode: 409 }); await service.updateStatus('EN001', 'COMPLETED'); await expect(service.updateStatus('EN001', 'CANCELLED')).rejects.toMatchObject({ statusCode: 409 }); await expect(service.updateEnrollment('EN001', input)).rejects.toMatchObject({ statusCode: 409 }); });
  it('deletes through confirmation', async () => { const user = userEvent.setup(); open(); await user.click((await row('Priya Patel', 'Computer Science')).getByRole('button', { name: 'Delete enrollment' })); await user.click(button('Confirm')); await waitFor(() => { expect(screen.getAllByText('Rahul Sharma')).toHaveLength(2); expect(screen.queryByText('Priya Patel')).not.toBeInTheDocument(); }); });
  it('cancels deletion', async () => { const user = userEvent.setup(); open(); await user.click((await row('Priya Patel', 'Computer Science')).getByRole('button', { name: 'Delete enrollment' })); await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' })); expect(db.enrollments).toHaveLength(seed.length); });
  it('protects enrollment with attendance', async () => { attendanceRepository.records.push({ enrollmentId: 'EN001' } as (typeof attendanceRepository.records)[number]); await expect(service.deleteEnrollment('EN001')).rejects.toMatchObject({ statusCode: 409 }); });
  it('protects enrollment with results', async () => { resultRepository.results.push({ enrollmentId: 'EN001' } as (typeof resultRepository.results)[number]); await expect(service.deleteEnrollment('EN001')).rejects.toMatchObject({ statusCode: 409 }); });
  it('searches with debounce', async () => { const user = userEvent.setup(); open(); await screen.findByText('Priya Patel'); await user.type(screen.getByLabelText('Search enrollments'), 'ROLL002'); await waitFor(() => { expect(screen.getByText('Priya Patel')).toBeInTheDocument(); expect(screen.queryByText('Rahul Sharma')).not.toBeInTheDocument(); }, { timeout: 3000 }); });
  it('filters by student', async () => { const user = userEvent.setup(); open(); await screen.findByText('Priya Patel'); await user.selectOptions(screen.getByLabelText('Filter by student'), 'ST002'); await waitFor(() => { expect(screen.getByText('Priya Patel')).toBeInTheDocument(); expect(screen.queryByText('Rahul Sharma')).not.toBeInTheDocument(); }); });
  it('filters by course', async () => { const user = userEvent.setup(); open(); await screen.findByText('Priya Patel'); await user.selectOptions(screen.getByLabelText('Filter by course'), 'CR002'); await waitFor(() => { expect(screen.getByText('WD101')).toBeInTheDocument(); expect(screen.queryByText('CS101')).not.toBeInTheDocument(); }); });
  it('filters by status', async () => { await service.updateStatus('EN003', 'COMPLETED'); const user = userEvent.setup(); open(); await screen.findByText('Priya Patel'); await user.selectOptions(screen.getByLabelText('Filter by status'), 'COMPLETED'); await waitFor(() => { expect(screen.getByText('Priya Patel')).toBeInTheDocument(); expect(screen.queryByText('Rahul Sharma')).not.toBeInTheDocument(); }); });
  it('paginates records', async () => { const response = await service.getEnrollments({ ...filters, page: 2, limit: 1 }); expect(response.items).toHaveLength(1); expect(response.pagination).toMatchObject({ page: 2, total: seed.length, totalPages: seed.length }); });
  it('handles missing enrollment', async () => { await expect(service.getEnrollment('missing')).rejects.toMatchObject({ statusCode: 404 }); });
  it.each(['TEACHER', 'STUDENT'] as const)('denies %s access', async role => { await loginAs(role); await expect(service.getEnrollments(filters)).rejects.toMatchObject({ statusCode: 403 }); await expect(service.createEnrollment(input)).rejects.toMatchObject({ statusCode: 403 }); });
});
