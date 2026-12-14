import '../utils/integration-setup';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { screen, within, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import Page from '../../src/features/courses/pages/CourseListPage';
import { academicService as service } from '../../src/features/academic/services/academic.service';
import { academicRepository as db } from '../../src/mocks/academic.repository';
import { examRepository } from '../../src/mocks/exam.repository';
import { enrollmentRepository } from '../../src/mocks/enrollment.repository';
vi.mock('../../src/config/env', async (importOriginal) => {
 const original = await importOriginal<typeof import('../../src/config/env')>();
 return { ...original, env: { ...original.env, IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: true, ENABLE_DEBUG: false } };
});
const kind = 'courses' as const;
const courses = structuredClone(db.courses);
const subjects = structuredClone(db.subjects);
const exams = structuredClone(examRepository.exams);
const enrollments = structuredClone(enrollmentRepository.enrollments);
const seed = structuredClone(db[kind]);
const filters = {search:'', status:'ALL' as const, page:1, limit:10};
const input = {code:'TEST-101',name:'Integration Course',description:'Test record',parentId:'TCH001',credits:4};
function reset() { db.courses=structuredClone(courses); db.subjects=structuredClone(subjects); examRepository.exams=structuredClone(exams); enrollmentRepository.enrollments=structuredClone(enrollments); }
beforeEach(async()=>{reset(); await loginAs('ADMIN');});
afterEach(()=>{cleanup(); reset();});
const open=()=>renderWithProviders(<Page/>);
const button=(name:string)=>screen.getByRole('button',{name});
async function row(code:string){const cell=await screen.findByText(code); const tr=cell.closest('tr'); if(!tr) throw new Error('Missing row'); return within(tr);}
describe('Course management integration',()=>{
 it('renders seed records',async()=>{open(); expect(
  await screen.findByText('Course Management')
).toBeInTheDocument(); for(const item of seed) expect(await screen.findByText(item.code)).toBeInTheDocument();});
 it('creates through form and refreshes list',async()=>{const user=userEvent.setup(); open(); await screen.findByText(seed[0].code); await user.click(button('Add Course')); await user.type(await screen.findByLabelText('Course Code'),input.code); await user.type(screen.getByLabelText('Course Name'),input.name); await user.selectOptions(screen.getByLabelText('Assign Teacher'),input.parentId); await user.click(button('Create Course')); expect(await screen.findByText('Course Details')).toBeInTheDocument(); await user.click(button('Back')); expect(await screen.findByText(input.code)).toBeInTheDocument();});
 it('validates empty form',async()=>{const user=userEvent.setup(); open(); await screen.findByText(seed[0].code); await user.click(button('Add Course')); await user.click(await screen.findByRole('button',{name:'Create Course'})); expect(await screen.findByText('Code is required')).toBeInTheDocument(); expect(db[kind]).toHaveLength(seed.length);});
 it('rejects duplicate code',async()=>{await expect(service.create(kind,{...input,code:seed[0].code.toLowerCase()})).rejects.toMatchObject({statusCode:409});});
 it('rejects missing parent',async()=>{await expect(service.create(kind,{...input,parentId:'missing'})).rejects.toMatchObject({statusCode:404});});
 it('updates through edit form',async()=>{const user=userEvent.setup(); open(); await user.click((await row(seed[0].code)).getByRole('button',{name:'Edit Course'})); const field=await screen.findByLabelText('Course Name'); await user.clear(field); await user.type(field,'Updated Course'); await user.click(button('Update Course')); expect(await screen.findByText('Course Details')).toBeInTheDocument(); expect((await service.getById(kind,seed[0].id)).name).toBe('Updated Course');});
 it('views details',async()=>{const user=userEvent.setup(); open(); await user.click((await row(seed[0].code)).getByRole('button',{name:'View Course'})); expect(await screen.findByText('Course Details')).toBeInTheDocument();});
 it('changes status',async()=>{const user=userEvent.setup(); open(); await user.click((await row(seed[0].code)).getByRole('button',{name:'Deactivate'})); await user.click(button('Confirm')); await waitFor(()=>expect(db[kind].find(x=>x.id===seed[0].id)?.status).toBe('INACTIVE')); await user.click((await row(seed[0].code)).getByRole('button',{name:'Activate'})); await user.click(button('Confirm')); await waitFor(()=>expect(db[kind].find(x=>x.id===seed[0].id)?.status).toBe('ACTIVE'));});
 it('deletes unreferenced record',async()=>{await service.create(kind,input); const user=userEvent.setup(); open(); await user.click((await row(input.code)).getByRole('button',{name:'Delete Course'})); await user.click(button('Confirm')); await waitFor(()=>{expect(screen.getByText(seed[0].code)).toBeInTheDocument(); expect(screen.queryByText(input.code)).not.toBeInTheDocument();});});
 it('cancels deletion',async()=>{const user=userEvent.setup(); open(); await user.click((await row(seed[0].code)).getByRole('button',{name:'Delete Course'})); await user.click(button('Cancel')); expect(screen.getByText(seed[0].code)).toBeInTheDocument();});
 it('searches with debounce',async()=>{const user=userEvent.setup(); open(); await screen.findByText(seed[1].code); await user.type(screen.getByLabelText('Search courses'),seed[0].code); await waitFor(()=>{expect(screen.getByText(seed[0].code)).toBeInTheDocument(); expect(screen.queryByText(seed[1].code)).not.toBeInTheDocument();},{timeout:3000});});
 it('filters status',async()=>{await service.updateStatus(kind,seed[0].id,'INACTIVE'); const user=userEvent.setup(); open(); await screen.findByText(seed[1].code); await user.selectOptions(screen.getByLabelText('Filter by status'),'INACTIVE'); await waitFor(()=>{expect(screen.getByText(seed[0].code)).toBeInTheDocument(); expect(screen.queryByText(seed[1].code)).not.toBeInTheDocument();});});
 it('paginates records',async()=>{const result=await service.getList(kind,{...filters,limit:1,page:2}); expect(result.items).toHaveLength(1); expect(result.pagination).toMatchObject({page:2,total:seed.length,totalPages:seed.length});});
 it('handles missing record',async()=>{await expect(service.getById(kind,'missing')).rejects.toMatchObject({statusCode:404});});
 it.each(['TEACHER','STUDENT'] as const)('denies %s',async(role)=>{await loginAs(role); await expect(service.getList(kind,filters)).rejects.toMatchObject({statusCode:403}); await expect(service.create(kind,input)).rejects.toMatchObject({statusCode:403});});
 it('protects courses with subjects',async()=>{await expect(service.remove(kind,'CR001')).rejects.toMatchObject({statusCode:409});});
 it('protects courses with enrollments',async()=>{db.subjects=[]; await expect(service.remove(kind,'CR001')).rejects.toMatchObject({statusCode:409});});
});
