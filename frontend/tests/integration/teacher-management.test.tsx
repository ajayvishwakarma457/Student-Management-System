import '../utils/integration-setup';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { screen, waitFor, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import TeacherListPage from '../../src/features/teachers/pages/TeacherListPage';
import CreateTeacherPage from '../../src/features/teachers/pages/CreateTeacherPage';
import EditTeacherPage from '../../src/features/teachers/pages/EditTeacherPage';
import TeacherDetailsPage from '../../src/features/teachers/pages/TeacherDetailsPage';
import { teacherService as service } from '../../src/features/teachers/services/teacher.service';
import { teacherRepository as db } from '../../src/mocks/teacher.repository';

vi.mock('../../src/config/env', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/config/env')>();
  return { ...original, env: { ...original.env, IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: true, ENABLE_DEBUG: false, API_BASE_URL: 'https://api.example.test/api/v1' } };
});


const seed = structuredClone(db.teachers);
const filters = { search: '', status: 'ALL' as const, page: 1, limit: 10 };
const input = { employeeCode: 'TEST-001', firstName: 'Integration', lastName: 'Teacher', email: 'integration@example.test', phone: '+12025550109', qualification: 'M.Tech', specialization: 'Engineering' };
beforeEach(async () => { db.teachers = structuredClone(seed); await loginAs('ADMIN'); });
afterEach(() => { cleanup(); db.teachers = structuredClone(seed); });
function open(route = '/admin/teachers') {
  return renderWithProviders(<Routes>
    <Route path="/admin/teachers" element={<TeacherListPage />} />
    <Route path="/admin/teachers/create" element={<CreateTeacherPage />} />
    <Route path="/admin/teachers/:id" element={<TeacherDetailsPage />} />
    <Route path="/admin/teachers/:id/edit" element={<EditTeacherPage />} />
  </Routes>, { route });
}
const button = (name: string) => screen.getByRole('button', { name });
async function row(email: string) {
  const cell = await screen.findByText(email);
  const parent = cell.closest('tr');
  if (!parent) throw new Error('Teacher row missing');
  return within(parent);
}
async function fill(user: ReturnType<typeof userEvent.setup>) {
  for (const [label, value] of [['Employee Code', input.employeeCode], ['First Name', input.firstName], ['Last Name', input.lastName], ['Email Address', input.email], ['Phone Number', input.phone], ['Qualification', input.qualification], ['Specialization', input.specialization]]) {
    await user.type(screen.getByLabelText(label), value);
  }
}
describe('Teacher management integration', () => {
  it('renders seed teachers', async () => {
    open();
    expect(screen.getByText('Teacher Management')).toBeInTheDocument();
    for (const teacher of seed) expect(await screen.findByText(teacher.email)).toBeInTheDocument();
  });
  it('creates teacher and refreshes list', async () => {
    const user = userEvent.setup(); open();
    await screen.findByText('rajesh@example.com');
    await user.click(button('Add Teacher')); await fill(user);
    await user.click(button('Create Teacher'));
    expect(await screen.findByText('Teacher Details')).toBeInTheDocument();
    await user.click(button('Back'));
    expect(await screen.findByText(input.email)).toBeInTheDocument();
    expect((await service.getTeachers(filters)).items).toEqual(expect.arrayContaining([expect.objectContaining(input)]));
  });
  it('blocks invalid form', async () => {
    const user = userEvent.setup(); open('/admin/teachers/create');
    await user.click(button('Create Teacher'));
    expect(await screen.findByText('Employee code is required')).toBeInTheDocument();
    expect(db.teachers).toHaveLength(seed.length);
  });
  it('rejects duplicate email', async () => {
    await expect(service.createTeacher({...input, email: seed[0].email})).rejects.toMatchObject({statusCode:409});
  });
  it('rejects duplicate employee code', async () => {
    await expect(service.createTeacher({...input, employeeCode: seed[0].employeeCode})).rejects.toMatchObject({statusCode:409});
  });
  it('updates through actual edit page', async () => {
    const user = userEvent.setup(); open();
    await user.click((await row(seed[0].email)).getByRole('button',{name:'Edit teacher'}));
    const field = await screen.findByLabelText('First Name');
    await user.clear(field); await user.type(field,'Updated');
    await user.click(button('Update Teacher'));
    expect(await screen.findByText('Teacher Details')).toBeInTheDocument();
    expect((await service.getTeacher(seed[0].id)).firstName).toBe('Updated');
  });
  it('views teacher details', async () => {
    const user = userEvent.setup(); open();
    await user.click((await row(seed[0].email)).getByRole('button',{name:'View teacher'}));
    expect(await screen.findByText('Teacher Details')).toBeInTheDocument();
    expect(await screen.findByText(seed[0].phone)).toBeInTheDocument();
  });
  it.each([['pooja@example.com','Activate teacher','ACTIVE'],['amit@example.com','Deactivate teacher','INACTIVE']] as const)('changes status for %s', async (email, action, status) => {
    const user = userEvent.setup(); open();
    await user.click((await row(email)).getByRole('button',{name:action}));
    await user.click(button('Confirm'));
    await waitFor(async () => expect((await row(email)).getByText(status)).toBeInTheDocument());
    expect(db.teachers.find(t=>t.email===email)?.status).toBe(status);
  });
  it('deletes unassigned teacher', async () => {
    const user = userEvent.setup(); open();
    await user.click((await row('pooja@example.com')).getByRole('button',{name:'Delete teacher'}));
    await user.click(button('Confirm'));
    await waitFor(() => { expect(screen.queryByText('pooja@example.com')).not.toBeInTheDocument(); expect(screen.getByText('rajesh@example.com')).toBeInTheDocument(); });
    expect(db.teachers.some(t=>t.id==='TCH004')).toBe(false);
  });
  it('cancels deletion', async () => {
    const user = userEvent.setup(); open();
    await user.click((await row('pooja@example.com')).getByRole('button',{name:'Delete teacher'}));
    await user.click(button('Cancel'));
    expect(screen.getByText('pooja@example.com')).toBeInTheDocument();
    expect(db.teachers).toHaveLength(seed.length);
  });
  it('protects assigned teacher', async () => {
    await expect(service.deleteTeacher('TCH001')).rejects.toMatchObject({statusCode:409});
    expect(db.teachers.some(t=>t.id==='TCH001')).toBe(true);
  });
  it('searches teachers', async () => {
    const user = userEvent.setup(); open();
    await screen.findByText('neha@example.com');
    await user.type(screen.getByLabelText('Search teachers'),'rajesh@example.com');
    await waitFor(()=>{expect(screen.getByText('rajesh@example.com')).toBeInTheDocument(); expect(screen.queryByText('neha@example.com')).not.toBeInTheDocument();},{timeout:3000});
  });
  it('filters inactive teachers', async () => {
    const user = userEvent.setup(); open();
    await screen.findByText('rajesh@example.com');
    await user.selectOptions(screen.getByLabelText('Teacher status'),'INACTIVE');
    await waitFor(()=>{expect(screen.getByText('pooja@example.com')).toBeInTheDocument(); expect(screen.queryByText('rajesh@example.com')).not.toBeInTheDocument();});
  });
  it('paginates teachers', async () => {
    const first = await service.getTeachers({...filters,limit:2});
    const second = await service.getTeachers({...filters,limit:2,page:2});
    expect(first.pagination.total).toBe(seed.length);
    expect(first.items).toHaveLength(2); expect(second.items).toHaveLength(2);
    expect(first.items.map(t=>t.id)).not.toEqual(second.items.map(t=>t.id));
  });
  it('retrieves active teachers only', async () => {
    const active = await service.getActiveTeachers();
    expect(active.map(t=>t.id)).toEqual(seed.filter(t=>t.status==='ACTIVE').map(t=>t.id));
  });
  it('handles list errors', async () => {
    vi.spyOn(service,'getTeachers').mockRejectedValue(new Error('Synthetic failure'));
    open(); expect(await screen.findByText('Unable to load teachers')).toBeInTheDocument();
  });
  it.each(['TEACHER','STUDENT'] as const)('denies %s service access', async role => {
    await loginAs(role);
    await expect(service.getTeachers(filters)).rejects.toMatchObject({statusCode:403});
  });
  it('rejects missing teacher', async () => {
    await expect(service.getTeacher('missing')).rejects.toMatchObject({statusCode:404});
  });
});
