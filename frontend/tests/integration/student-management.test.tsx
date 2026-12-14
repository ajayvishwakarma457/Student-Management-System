import '../utils/integration-setup';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { screen, waitFor, within, fireEvent, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import StudentListPage from '../../src/features/students/pages/StudentListPage';
import CreateStudentPage from '../../src/features/students/pages/CreateStudentPage';
import EditStudentPage from '../../src/features/students/pages/EditStudentPage';
import StudentDetailsPage from '../../src/features/students/pages/StudentDetailsPage';
import StudentProfilePage from '../../src/features/student-profiles/pages/StudentProfilePage';
import { studentService } from '../../src/features/students/services/student.service';
import { studentProfileService } from '../../src/features/student-profiles/services/student-profile.service';
import { studentRepository } from '../../src/mocks/student.repository';

vi.mock('../../src/config/env', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/config/env')>();
  return { ...original, env: { ...original.env, IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: true, ENABLE_DEBUG: false, API_BASE_URL: 'https://api.example.test/api/v1' } };
});

const seed = structuredClone(studentRepository);
const filters = { search: '', status: 'ALL' as const, page: 1, limit: 10 };
const input = { firstName: 'Integration', lastName: 'Student', email: 'integration@example.test', rollNumber: 'TEST-001' };
const profile = { dateOfBirth: '2005-05-15', gender: 'OTHER' as const, phone: '+12025550103', address: 'Synthetic Test Address', guardianName: 'Test Guardian', guardianPhone: '+12025550104' };
// Services replace arrays on deletion. Restore the current properties, not captured array references.
function restoreStudents() {
  studentRepository.students.splice(0, studentRepository.students.length, ...structuredClone(seed.students));
  studentRepository.profiles.splice(0, studentRepository.profiles.length, ...structuredClone(seed.profiles));
}
beforeEach(async () => { restoreStudents(); await loginAs('ADMIN'); });
afterEach(() => { cleanup(); restoreStudents(); });
function open(route = '/admin/students') {
  return renderWithProviders(<Routes>
    <Route path="/admin/students" element={<StudentListPage />} />
    <Route path="/admin/students/create" element={<CreateStudentPage />} />
    <Route path="/admin/students/:id" element={<StudentDetailsPage />} />
    <Route path="/admin/students/:id/edit" element={<EditStudentPage />} />
    <Route path="/admin/students/:id/profile" element={<StudentProfilePage />} />
  </Routes>, { route });
}
const button = (name: string) => screen.getByRole('button', { name });
async function row(email: string) {
  const cell = await screen.findByText(email);
  const parent = cell.closest('tr');
  if (!parent) throw new Error('Student row missing');
  return within(parent);
}
async function fill(user: ReturnType<typeof userEvent.setup>, values = input) {
  for (const [label, value] of [['First Name', values.firstName], ['Last Name', values.lastName], ['Email Address', values.email], ['Roll Number', values.rollNumber]]) {
    const field = screen.getByLabelText(label); await user.clear(field); await user.type(field, value);
  }
}

describe('Student management integration', () => {
  it('renders seed students', async () => { open(); expect(await screen.findByText('Student Management')).toBeInTheDocument(); for (const student of seed.students) expect(await screen.findByText(student.email)).toBeInTheDocument(); });
  it('creates through the actual form', async () => { const user = userEvent.setup(); open(); await user.click(button('Add Student')); await fill(user); await user.click(button('Create Student')); expect(await screen.findByText('Student Details')).toBeInTheDocument(); expect((await studentService.getStudents(filters)).items).toEqual(expect.arrayContaining([expect.objectContaining(input)])); await user.click(button('Back')); expect(await screen.findByText(input.email)).toBeInTheDocument(); });
  it('blocks empty form', async () => { const user = userEvent.setup(); open('/admin/students/create'); await user.click(button('Create Student')); await waitFor(() => expect(screen.getByLabelText('First Name')).toHaveAttribute('aria-invalid', 'true')); expect(studentRepository.students).toHaveLength(seed.students.length); });
  it.each([{email:'rahul@example.com'}, {rollNumber:'ROLL001'}])('rejects duplicate %o', async (duplicate) => { const user = userEvent.setup(); open('/admin/students/create'); await fill(user, {...input,...duplicate}); await user.click(button('Create Student')); expect(await screen.findByText('Email or roll number already exists.')).toBeInTheDocument(); });
  it('updates through the actual form', async () => { const user = userEvent.setup(); open('/admin/students/ST001/edit'); await screen.findByDisplayValue('Rahul'); await fill(user, {...input, email:'rahul@example.com', rollNumber:'ROLL001'}); await user.click(button('Update Student')); expect(await screen.findByText('Student Details')).toBeInTheDocument(); expect(await studentService.getStudent('ST001')).toMatchObject({firstName:input.firstName}); });
  it('opens student details', async () => { const user = userEvent.setup(); open(); await user.click((await row('rahul@example.com')).getByRole('button',{name:'View student'})); expect(await screen.findByText('Student Details')).toBeInTheDocument(); });
  it.each([['rahul@example.com','ST001','Deactivate','INACTIVE'],['amit@example.com','ST003','Activate','ACTIVE']])('changes status for %s', async (email,id,action,status) => { const user = userEvent.setup(); open(); await user.click((await row(email)).getByRole('button',{name:action})); await user.click(button('Confirm')); await waitFor(async () => expect((await studentService.getStudent(id)).status).toBe(status)); await waitFor(() => expect(screen.queryByText('Confirm status')).not.toBeInTheDocument()); expect((await row(email)).getByText(status)).toBeInTheDocument(); });
  it('deletes a temporary student', async () => { const created = await studentService.createStudent(input); const user = userEvent.setup(); open(); await user.click((await row(input.email)).getByRole('button',{name:'Delete student'})); await user.click(button('Confirm')); await waitFor(() => expect(studentRepository.students.some(s=>s.id===created.id)).toBe(false)); await waitFor(() => { expect(screen.getByText('rahul@example.com')).toBeInTheDocument(); expect(screen.queryByText(input.email)).not.toBeInTheDocument(); }); });
  it('cancels deletion', async () => { const user = userEvent.setup(); open(); await user.click((await row('amit@example.com')).getByRole('button',{name:'Delete student'})); await user.click(button('Cancel')); expect(await screen.findByText('amit@example.com')).toBeInTheDocument(); expect(studentRepository.students).toHaveLength(seed.students.length); });
  it('searches after debounce', async () => { const user = userEvent.setup(); open(); await screen.findByText('priya@example.com'); await user.type(screen.getByLabelText('Search students'),'rahul@example.com'); await waitFor(() => { expect(screen.getByText('rahul@example.com')).toBeInTheDocument(); expect(screen.queryByText('priya@example.com')).not.toBeInTheDocument(); },{timeout:3000}); });
  it('filters inactive students', async () => { const user = userEvent.setup(); open(); await screen.findByText('rahul@example.com'); await user.selectOptions(screen.getByLabelText('Student status'),'INACTIVE'); await waitFor(() => { expect(screen.getByText('amit@example.com')).toBeInTheDocument(); expect(screen.queryByText('rahul@example.com')).not.toBeInTheDocument(); }); });
  it('paginates service results', async () => { const first = await studentService.getStudents({...filters,limit:1}); const second = await studentService.getStudents({...filters,limit:1,page:2}); expect(first.pagination.total).toBe(seed.students.length); expect(first.items).toHaveLength(1); expect(second.items[0].id).not.toBe(first.items[0].id); });
  it('creates a profile through the actual form', async () => { const user = userEvent.setup(); open('/admin/students/ST002/profile'); const dob = await screen.findByLabelText('Date of Birth'); fireEvent.change(dob,{target:{value:profile.dateOfBirth}}); await user.selectOptions(screen.getByLabelText('Gender'),profile.gender); for (const [label,value] of [['Phone Number',profile.phone],['Address',profile.address],['Guardian Name',profile.guardianName],['Guardian Phone',profile.guardianPhone]]) await user.type(screen.getByLabelText(label),value); await user.click(button('Save Profile')); expect(await screen.findByText(profile.address)).toBeInTheDocument(); expect(await studentProfileService.getProfile('ST002')).toMatchObject(profile); });
  it('updates a profile through the actual form', async () => { const user = userEvent.setup(); open('/admin/students/ST001/profile'); await user.click(await screen.findByRole('button',{name:'Edit Profile'})); const address = screen.getByLabelText('Address'); await user.clear(address); await user.type(address,profile.address); await user.click(button('Save Profile')); expect(await screen.findByText(profile.address)).toBeInTheDocument(); expect(await studentProfileService.getProfile('ST001')).toMatchObject({address:profile.address}); });
  it('rejects invalid profile data', async () => { await expect(studentProfileService.createProfile('ST002',{...profile,phone:'123'})).rejects.toThrow(); expect(await studentProfileService.getProfile('ST002')).toBeNull(); });
  it('rejects duplicate profiles', async () => { await expect(studentProfileService.createProfile('ST001',profile)).rejects.toMatchObject({code:'CONFLICT'}); });
  it('protects students with profiles', async () => { await expect(studentService.deleteStudent('ST001')).rejects.toMatchObject({code:'CONFLICT'}); });
  it('handles list service errors', async () => { vi.spyOn(studentService,'getStudents').mockRejectedValue(new Error('Test failure')); open(); expect(await screen.findByText('Unable to load students')).toBeInTheDocument(); });
  it.each(['TEACHER','STUDENT'] as const)('rejects unauthorized %s service access', async role => { await loginAs(role); await expect(studentService.getStudents(filters)).rejects.toMatchObject({code:'FORBIDDEN'}); await expect(studentProfileService.getProfile('ST001')).rejects.toMatchObject({code:'FORBIDDEN'}); });
});
