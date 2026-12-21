import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Student } from '../../../src/features/students/types/student.types';
import type { Exam } from '../../../src/features/exams/types/exam.types';
import type { Result, Grade, ResultStatus } from '../../../src/features/results/types/result.types';
import type { TeacherResource } from '../../../src/features/teacher-portal/types/teacher-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'Student Results', exact: true });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search resources' });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter by status' });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => page.getByRole('button', { name: 'Next page', exact: true });
const previous = (page: Page) => page.getByRole('button', { name: 'Previous page', exact: true });
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load results' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function ready(page: Page) {
  await expectPath(page, ROUTES.TEACHER.RESULTS);
  await expect(heading(page, 'Student Results')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openResults(page: Page) {
  await navigateTo(page, 'TEACHER', 'Results');
  await ready(page);
}
async function range(page: Page, start: number, end: number, total: number) {
  await expect(page.getByRole('navigation', { name: 'Table pagination' }))
    .toContainText(`Showing ${start}–${end} of ${total} records`);
}
type ResultRow = [string, string, string, string];
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const DS = 'Data Structures Midterm';
const ALGO = 'Algorithms Final';
const REACT = 'React Practical';
const NODE = 'Node Unit Test';
const RETAKE = 'Data Structures Retake';
const makeRow = (student: string, exam: string, marks: number, total: number, pct: number, grade: Grade, status: ResultStatus): ResultRow =>
  [student, exam, marks + '/' + total + ' · ' + pct + '% · Grade ' + grade, status];
async function rows(page: Page, expected: ResultRow[]) {
  if (expected.length === 0) {
    await expect(table(page).getByText('No assigned records found.', { exact: true })).toBeVisible();
    await expect(table(page).locator('tbody td')).toHaveCount(1);
  } else {
    await expect(table(page).locator('tbody tr')).toHaveCount(expected.length);
    await expect(table(page).locator('tbody td')).toHaveText(expected.flat());
  }
}
async function signIn(page: Page, role: Role) {
  await expectLoginPage(page);
  const credentials = credentialsFor(role);
  await page.getByLabel('Email address', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await button(page, 'Sign In').click();
  await expectDashboard(page, role);
}
async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}

interface Fixture {
  coursePatches?: (Partial<Course> & Pick<Course, 'id'>)[];
  subjectPatches?: (Partial<Subject> & Pick<Subject, 'id'>)[];
  studentPatches?: (Partial<Student> & Pick<Student, 'id'>)[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  subjects?: Subject[];
  enrollments?: Enrollment[];
  exams?: Exam[];
  results?: Result[];
  teacherState?: 'INACTIVE' | 'MISSING';
}
async function seed(page: Page, fixture: Fixture) {
  // All fixtures are synthetic and isolated to the browser's mock repositories.
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const studentPath = '/src/mocks/student.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const teacherPath = '/src/mocks/teacher.repository.ts';
    const examPath = '/src/mocks/exam.repository.ts';
    const resultPath = '/src/mocks/result.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { studentRepository } = await import(/* @vite-ignore */ studentPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { teacherRepository } = await import(/* @vite-ignore */ teacherPath);
    const { examRepository } = await import(/* @vite-ignore */ examPath);
    const { resultRepository } = await import(/* @vite-ignore */ resultPath);
    for (const patch of input.coursePatches ?? []) {
      const item = academicRepository.courses.find((c: Course) => c.id === patch.id);
      if (!item) throw new Error('Missing course fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    for (const patch of input.subjectPatches ?? []) {
      const item = academicRepository.subjects.find((s: Subject) => s.id === patch.id);
      if (!item) throw new Error('Missing subject fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    for (const patch of input.studentPatches ?? []) {
      const item = studentRepository.students.find((s: Student) => s.id === patch.id);
      if (!item) throw new Error('Missing student fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    for (const patch of input.enrollmentPatches ?? []) {
      const item = enrollmentRepository.enrollments.find((e: Enrollment) => e.id === patch.id);
      if (!item) throw new Error('Missing enrollment fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    academicRepository.subjects.push(...(input.subjects ?? []));
    enrollmentRepository.enrollments.push(...(input.enrollments ?? []));
    examRepository.exams.push(...(input.exams ?? []));
    resultRepository.results.push(...(input.results ?? []));
    if (input.teacherState) {
      const teacher = teacherRepository.teachers.find((item: { id: string }) => item.id === 'TCH001');
      if (!teacher) throw new Error('Missing teacher fixture');
      if (input.teacherState === 'INACTIVE') teacher.status = 'INACTIVE';
      else teacherRepository.teachers = teacherRepository.teachers.filter((item: { id: string }) => item.id !== 'TCH001');
    }
  }, fixture);
}
async function openSeeded(page: Page, fixture: Fixture) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, fixture);
  await signIn(page, 'TEACHER');
  await openResults(page);
}
function exam(id: string, overrides: Partial<Exam> = {}): Exam {
  return { id, name: id, courseId: 'CR001', subjectId: 'SB001', type: 'MIDTERM', examDate: '2026-12-10',
    startTime: '10:00', duration: 60, totalMarks: 100, passingMarks: 40,
    description: '', status: 'COMPLETED', createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
const EXAMS = [
  exam('EX-DS', { name: DS }),
  exam('EX-ALGO', { name: ALGO, subjectId: 'SB002', type: 'FINAL', totalMarks: 75, passingMarks: 30 }),
  exam('EX-REACT', { name: REACT, courseId: 'CR002', subjectId: 'SB003', type: 'PRACTICAL', totalMarks: 80, passingMarks: 32 }),
  exam('EX-NODE', { name: NODE, courseId: 'CR002', subjectId: 'SB004', type: 'UNIT_TEST', totalMarks: 50, passingMarks: 20 }),
  exam('EX-RETAKE', { name: RETAKE, examDate: '2026-12-11', totalMarks: 50, passingMarks: 20 }),
];
function result(id: string, marks: number, grade: Grade, status: ResultStatus, overrides: Partial<Result> = {}): Result {
  return { id, studentId: 'ST001', enrollmentId: 'EN001', examId: 'EX-DS',
    marksObtained: marks, totalMarks: 100, passingMarks: 40, percentage: marks, grade, status,
    remarks: 'Synthetic private result remark', createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
const BASE = [
  result('E2E-R1',95,'A+','PASS'),
  result('E2E-R2',0,'F','FAIL',{studentId:'ST002',enrollmentId:'EN003'}),
  result('E2E-R3',61,'A','PASS',{examId:'EX-ALGO',totalMarks:75,passingMarks:30,percentage:81.33}),
  result('E2E-R4',53,'B+','PASS',{examId:'EX-ALGO',studentId:'ST002',enrollmentId:'EN003',totalMarks:75,passingMarks:30,percentage:70.67}),
  result('E2E-R5',51,'B','PASS',{examId:'EX-REACT',enrollmentId:'EN002',totalMarks:80,passingMarks:32,percentage:63.75}),
  result('E2E-R6',25,'C','PASS',{examId:'EX-NODE',enrollmentId:'EN002',totalMarks:50,passingMarks:20,percentage:50}),
  result('E2E-R7',20,'D','PASS',{examId:'EX-RETAKE',totalMarks:50,passingMarks:20,percentage:40}),
  result('E2E-R8',19,'F','FAIL',{examId:'EX-RETAKE',studentId:'ST002',enrollmentId:'EN003',totalMarks:50,passingMarks:20,percentage:38}),
];
const BASE_ROWS = [
  makeRow(RAHUL,DS,95,100,95,'A+','PASS'),
  makeRow(PRIYA,DS,0,100,0,'F','FAIL'),
  makeRow(RAHUL,ALGO,61,75,81.33,'A','PASS'),
  makeRow(PRIYA,ALGO,53,75,70.67,'B+','PASS'),
  makeRow(RAHUL,REACT,51,80,63.75,'B','PASS'),
  makeRow(RAHUL,NODE,25,50,50,'C','PASS'),
  makeRow(RAHUL,RETAKE,20,50,40,'D','PASS'),
  makeRow(PRIYA,RETAKE,19,50,38,'F','FAIL'),
];
const BASE_FIXTURE = {exams:EXAMS,results:BASE};
const FOREIGN_SUBJECT: Subject = {id:'E2E-MATH',code:'E2E-MATH',name:'Foreign Subject',courseId:'CR003',credits:3,
  description:'',status:'ACTIVE',createdAt:STAMP,updatedAt:STAMP};
const FOREIGN_ENROLLMENT: Enrollment = {id:'E2E-FOREIGN-EN',studentId:'ST001',courseId:'CR003',
  enrollmentDate:'2026-12-01',notes:'',status:'ACTIVE',createdAt:STAMP,updatedAt:STAMP};
const FOREIGN_EXAM = exam('E2E-FOREIGN-EXAM',{name:'Foreign Mathematics Exam',courseId:'CR003',subjectId:FOREIGN_SUBJECT.id});
const FOREIGN_RESULT = result('E2E-FOREIGN-R',100,'A+','PASS',{examId:FOREIGN_EXAM.id,enrollmentId:FOREIGN_ENROLLMENT.id});
const MANY_EXAMS = Array.from({length:28},(_,i)=>exam('EXT-EX-'+i,{
  name:`${i<21?'Foundation':'Advanced'} Exam ${String(i+1).padStart(2,'0')}`,
  courseId:i%2===0?'CR001':'CR002',subjectId:i%2===0?'SB001':'SB003',
  examDate:`2026-12-${String(i+1).padStart(2,'0')}`,
}));
const MANY_RESULTS = MANY_EXAMS.map((e,i)=>result('EXT-R-'+i,i%3===0?30:90,i%3===0?'F':'A+',i%3===0?'FAIL':'PASS',{
  examId:e.id,enrollmentId:i%2===0?'EN001':'EN002',
}));
const MANY_ROWS = MANY_RESULTS.map((r,i)=>makeRow(RAHUL,MANY_EXAMS[i].name,r.marksObtained,100,r.percentage,r.grade,r.status));
const ALL_ROWS = [...BASE_ROWS,...MANY_ROWS];
const MANY_FIXTURE = {exams:[...EXAMS,...MANY_EXAMS],results:[...BASE,...MANY_RESULTS,result('INVALID',100,'A+','PASS',{examId:'missing'})]};

test('renders the empty Student Results page with correct table and default controls',async({teacherPage:page})=>{
  await openResults(page);
  await expect(page.getByText('View academic performance for your assigned courses.',{exact:true})).toBeVisible();
  await expect(page.getByText('Development preview — assigned resources only.',{exact:true})).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Student Name','Examination','Details','Status']);
  await expect(status(page)).toHaveValue('ALL');
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await expect(size(page)).toHaveValue('10');
  await rows(page,[]);
  await range(page,0,0,0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
});

test('shows exact names, marks, rounded percentages, all seven grades and statuses for owned results',async({page})=>{
  await openSeeded(page,BASE_FIXTURE);
  await rows(page,BASE_ROWS);
  await range(page,1,8,8);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses','PASS','FAIL']);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
});

test('preserves multiple exam results for the same student and multiple students per exam',async({page})=>{
  await openSeeded(page,BASE_FIXTURE);
  await search(page).fill(DS);
  await rows(page,[BASE_ROWS[0],BASE_ROWS[1]]);
  await search(page).fill(RAHUL);
  await rows(page,BASE_ROWS.filter(r=>r[0]===RAHUL));
  await range(page,1,5,5);
});

test('shows recorded results only and does not fabricate results for unrecorded exams',async({page})=>{
  await openSeeded(page,{exams:EXAMS,results:[]});
  await rows(page,[]);
  await range(page,0,0,0);
  await navigateTo(page,'TEACHER','Dashboard');
  const metric=(label:string)=>page.getByText(label,{exact:true}).locator('..').locator('xpath=following-sibling::p[1]');
  await expect(metric('Total Exams')).toHaveText('5');
  await expect(metric('Recorded Results')).toHaveText('0');
  await expect(metric('Pass Rate')).toHaveText('N/A');
});

test('shows full marks and exact passing boundary on non-100-mark exam',async({page})=>{
  await openSeeded(page,{exams:EXAMS,results:[
    result('FULL',50,'A+','PASS',{examId:'EX-RETAKE',totalMarks:50,passingMarks:20,percentage:100}),
    BASE[7],
    result('BOUNDARY',40,'D','PASS',{studentId:'ST002',enrollmentId:'EN003'}),
  ]});
  await rows(page,[makeRow(RAHUL,RETAKE,50,50,100,'A+','PASS'),BASE_ROWS[7],makeRow(PRIYA,DS,40,100,40,'D','PASS')]);
});

test('excludes valid other-teacher results for a shared student despite direct exam or name search',async({page})=>{
  await openSeeded(page,{subjects:[FOREIGN_SUBJECT],enrollments:[FOREIGN_ENROLLMENT],
    exams:[...EXAMS,FOREIGN_EXAM],results:[...BASE,FOREIGN_RESULT]});
  await rows(page,BASE_ROWS);
  await search(page).fill('Foreign Mathematics Exam');
  await rows(page,[]);
  await search(page).fill(RAHUL);
  await rows(page,BASE_ROWS.filter(r=>r[0]===RAHUL));
});

for(const [label,invalid] of [
  ['missing exam',result('BAD-EXAM',0,'F','FAIL',{examId:'missing'})],
  ['missing enrollment',result('BAD-ENROLLMENT',0,'F','FAIL',{enrollmentId:'missing'})],
  ['student/enrollment mismatch',result('BAD-STUDENT',0,'F','FAIL',{studentId:'ST002'})],
  ['exam/enrollment course mismatch',result('BAD-COURSE',0,'F','FAIL',{enrollmentId:'EN002'})],
  ['foreign enrollment with owned exam',result('BAD-FOREIGN-EN',0,'F','FAIL',{enrollmentId:FOREIGN_ENROLLMENT.id})],
  ['foreign exam with owned enrollment',result('BAD-FOREIGN-EXAM',0,'F','FAIL',{examId:FOREIGN_EXAM.id})],
] as const){
  test(`excludes result with ${label}`,async({page})=>{
    await openSeeded(page,{subjects:[FOREIGN_SUBJECT],enrollments:[FOREIGN_ENROLLMENT],
      exams:[...EXAMS,FOREIGN_EXAM],results:[BASE[0],invalid]});
    await rows(page,[BASE_ROWS[0]]);
    await expect(status(page).getByRole('option')).toHaveText(['All Statuses','PASS']);
  });
}

for(const [label,invalidExam] of [
  ['missing subject',exam('BAD-LINK',{subjectId:'missing'})],
  ['different owned course subject',exam('BAD-LINK',{subjectId:'SB003'})],
  ['foreign subject',exam('BAD-LINK',{subjectId:FOREIGN_SUBJECT.id})],
  ['missing course',exam('BAD-LINK',{courseId:'missing'})],
] as const){
  test(`excludes result for an invalid exam relationship: ${label}`,async({page})=>{
    await openSeeded(page,{subjects:[FOREIGN_SUBJECT],exams:[...EXAMS,invalidExam],
      results:[BASE[0],result('BAD-R',0,'F','FAIL',{examId:invalidExam.id})]});
    await rows(page,[BASE_ROWS[0]]);
    await range(page,1,1,1);
  });
}

test('retains historical results for completed and cancelled enrollments',async({page})=>{
  await openSeeded(page,{...BASE_FIXTURE,enrollmentPatches:[
    {id:'EN001',status:'COMPLETED'},{id:'EN003',status:'CANCELLED'},
  ]});
  await rows(page,BASE_ROWS);
});

test('retains linked historical results when a student, owned course or subject becomes inactive',async({page})=>{
  await openSeeded(page,{...BASE_FIXTURE,studentPatches:[{id:'ST002',status:'INACTIVE'}],
    subjectPatches:[{id:'SB001',status:'INACTIVE'}],coursePatches:[{id:'CR001',status:'INACTIVE'}]});
  await rows(page,BASE_ROWS);
});

test('updates displayed current student and exam names without changing saved grades',async({page})=>{
  await openSeeded(page,{studentPatches:[{id:'ST001',firstName:'Updated',lastName:'Learner'}],
    exams:[{...EXAMS[0],name:'Updated Exam'}],results:[BASE[0]]});
  await rows(page,[makeRow('Updated Learner','Updated Exam',95,100,95,'A+','PASS')]);
});

test('excludes results after course reassignment and preserves other course results',async({page})=>{
  await openSeeded(page,{...BASE_FIXTURE,coursePatches:[{id:'CR001',teacherId:'TCH002'}]});
  await rows(page,[BASE_ROWS[4],BASE_ROWS[5]]);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses','PASS']);
});

test('shows zero results when all previously owned courses are reassigned',async({page})=>{
  await openSeeded(page,{...BASE_FIXTURE,coursePatches:[{id:'CR001',teacherId:'TCH002'},{id:'CR002',teacherId:'TCH002'}]});
  await rows(page,[]);
  await range(page,0,0,0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
});

for(const [label,term,expected] of [
  ['partial student first name','rahul',BASE_ROWS.filter(r=>r[0]===RAHUL)],
  ['trimmed case-insensitive last name','  pAtEL  ',BASE_ROWS.filter(r=>r[0]===PRIYA)],
  ['exam name','algorithms',[BASE_ROWS[2],BASE_ROWS[3]]],
  ['marks fraction','61/75',[BASE_ROWS[2]]],
  ['decimal percentage','81.33%',[BASE_ROWS[2]]],
  ['grade label with punctuation','Grade A+',[BASE_ROWS[0]]],
  ['failing grade label','Grade F',[BASE_ROWS[1],BASE_ROWS[7]]],
  ['whitespace-only search','   ',BASE_ROWS],
] as const){
  test(`search supports ${label}`,async({page})=>{
    await openSeeded(page,BASE_FIXTURE);
    await search(page).fill(term);
    await rows(page,[...expected]);
    await range(page,1,expected.length,expected.length);
  });
}

for(const value of ['PASS','FAIL'] as const){
  test(`filters ${value} results and restores all records`,async({page})=>{
    await openSeeded(page,BASE_FIXTURE);
    const expected=BASE_ROWS.filter(r=>r[3]===value);
    await status(page).selectOption(value);
    await rows(page,expected);
    await range(page,1,expected.length,expected.length);
    await status(page).selectOption('ALL');
    await rows(page,BASE_ROWS);
  });
}

test('combines student search and status filters and recovers from no matching records',async({page})=>{
  await openSeeded(page,BASE_FIXTURE);
  await search(page).fill(RAHUL);
  await status(page).selectOption('FAIL');
  await rows(page,[]);
  await range(page,0,0,0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
  await search(page).clear();
  await rows(page,[BASE_ROWS[1],BASE_ROWS[7]]);
  await status(page).selectOption('PASS');
  await rows(page,BASE_ROWS.filter(r=>r[3]==='PASS'));
  await status(page).selectOption('ALL');
  await rows(page,BASE_ROWS);
});

test('does not display or search hidden remarks, email, roll number or internal reference fields',async({page})=>{
  await openSeeded(page,BASE_FIXTURE);
  for(const term of ['Synthetic private result remark','rahul@example.com','ROLL001','EN001','E2E-R1','EX-DS']){
    await expect(table(page).getByText(term,{exact:false})).toHaveCount(0);
    await search(page).fill(term);
    await rows(page,[]);
  }
  await search(page).clear();
  await rows(page,BASE_ROWS);
});

test('traverses all 36 permitted results across pages exactly once and backward',async({page})=>{
  await openSeeded(page,MANY_FIXTURE);
  for(let index=0;index<4;index++){
    const start=index*10;
    await rows(page,ALL_ROWS.slice(start,start+10));
    await range(page,start+1,Math.min(start+10,36),36);
    if(index<3)await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await previous(page).click();
  await rows(page,ALL_ROWS.slice(20,30));
  await range(page,21,30,36);
});

test('supports all page sizes and resets to page one on a size change',async({page})=>{
  await openSeeded(page,MANY_FIXTURE);
  await expect(size(page).getByRole('option')).toHaveText(['10 rows','25 rows','50 rows','100 rows']);
  await next(page).click();
  await next(page).click();
  await size(page).selectOption('25');
  await rows(page,ALL_ROWS.slice(0,25));
  await range(page,1,25,36);
  await next(page).click();
  await rows(page,ALL_ROWS.slice(25));
  await range(page,26,36,36);
  for(const limit of ['50','100']){
    await size(page).selectOption(limit);
    await rows(page,ALL_ROWS);
    await range(page,1,36,36);
    await expect(next(page)).toBeDisabled();
  }
  await size(page).selectOption('10');
  await rows(page,ALL_ROWS.slice(0,10));
});

test('resets page on search when filtered results still span multiple pages',async({page})=>{
  await openSeeded(page,MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await search(page).fill('Foundation');
  await rows(page,MANY_ROWS.slice(0,10));
  await range(page,1,10,21);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page,MANY_ROWS.slice(10,20));
  await search(page).clear();
  await rows(page,ALL_ROWS.slice(0,10));
});

test('resets page on PASS filtering and retains correct result counts',async({page})=>{
  await openSeeded(page,MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await status(page).selectOption('PASS');
  const filtered=ALL_ROWS.filter(r=>r[3]==='PASS');
  await rows(page,filtered.slice(0,10));
  await range(page,1,10,filtered.length);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page,filtered.slice(10,20));
  await status(page).selectOption('ALL');
  await rows(page,ALL_ROWS.slice(0,10));
});

test('is read-only and leaves result repositories unchanged during filtering',async({page})=>{
  await openSeeded(page,BASE_FIXTURE);
  const snapshot=()=>page.evaluate(async()=>{
    const path='/src/mocks/result.repository.ts';
    const {resultRepository}=await import(/* @vite-ignore */ path);
    return structuredClone(resultRepository.results);
  });
  const before=await snapshot();
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('spinbutton')).toHaveCount(0);
  await expect(page.getByRole('button',{name:/save results|delete result|marks entry|edit result|publish result/i})).toHaveCount(0);
  await status(page).selectOption('FAIL');
  await rows(page,[BASE_ROWS[1],BASE_ROWS[7]]);
  await navigateTo(page,'TEACHER','Dashboard');
  await openResults(page);
  await rows(page,BASE_ROWS);
  expect(await snapshot()).toEqual(before);
});

test('returns detached summary rows rather than full mutable result records',async({page})=>{
  await openSeeded(page,BASE_FIXTURE);
  const data=await page.evaluate(async()=>{
    const path='/src/features/teacher-portal/services/teacher-portal.service.ts';
    const {teacherPortalService}=await import(/* @vite-ignore */ path);
    const first=await teacherPortalService.getResources('results');
    first[0].status='FAIL';
    first.pop();
    return teacherPortalService.getResources('results');
  });
  expect(data).toEqual(BASE_ROWS.map(([name,course,description,status],i)=>({id:BASE[i].id,name,course,description,status})));
  await rows(page,BASE_ROWS);
});

test('teacher cannot directly call the admin-only mock result save and delete functions',async({page})=>{
  await openSeeded(page,{exams:EXAMS,results:[BASE[0]]});
  const data=await page.evaluate(async()=>{
    const path='/src/features/results/services/result.service.ts';
    const repositoryPath='/src/mocks/result.repository.ts';
    const {resultService}=await import(/* @vite-ignore */ path);
    const {resultRepository}=await import(/* @vite-ignore */ repositoryPath);
    const before=structuredClone(resultRepository.results);
    const errors=[];
    for(const operation of [
      ()=>resultService.saveBulkResults({examId:'EX-DS',records:[{studentId:'ST001',marksObtained:0,remarks:'Forbidden synthetic write'}]}),
      ()=>resultService.deleteResult('E2E-R1'),
    ]){
      try{await operation();errors.push(null);}
      catch(e){const err=e as {code:string;statusCode:number};errors.push({code:err.code,statusCode:err.statusCode});}
    }
    return {before,after:resultRepository.results,errors};
  });
  expect(data.errors).toEqual(Array(2).fill({code:'FORBIDDEN',statusCode:403}));
  expect(data.after).toEqual(data.before);
  await rows(page,[BASE_ROWS[0]]);
});

async function openAdminEditor(page:Page,fixture:Fixture,examId='EX-DS'){
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page,fixture);
  await signIn(page,'ADMIN');
  await navigateTo(page,'ADMIN','Results');
  await expect(heading(page,'Result Management')).toBeVisible();
  await page.getByLabel('Select Completed Exam',{exact:true}).selectOption(examId);
  await expect(page.getByRole('table',{name:'Student examination results',exact:true})).toBeVisible();
}
const marks=(page:Page,name:string)=>page.getByRole('spinbutton',{name:`Marks for ${name}`,exact:true});
const adminRow=(page:Page,name:string)=>page.getByRole('table',{name:'Student examination results',exact:true})
  .getByRole('row').filter({has:page.getByText(name,{exact:true})});
async function saveAdminResults(page:Page){
  await button(page,'Save Results').click();
  await expect(page.getByText('Results saved successfully.',{exact:true}).first()).toBeVisible();
  await expect(page.getByText(/^\d+ unsaved changes\.$/)).toHaveCount(0);
  await expect(button(page,'Save Results')).toBeDisabled();
}
async function teacherAfterAdmin(page:Page){
  await logout(page);
  await signIn(page,'TEACHER');
  await expect(heading(page,'Welcome, Rajesh Sharma')).toBeVisible();
}
const metric=(page:Page,label:string)=>page.getByText(label,{exact:true}).locator('..').locator('xpath=following-sibling::p[1]');

test('shows actual admin-saved marks, grades and a 50 percent dashboard pass rate',async({page})=>{
  await openAdminEditor(page,{exams:EXAMS});
  await marks(page,RAHUL).fill('85');
  await marks(page,PRIYA).fill('35');
  await saveAdminResults(page);
  await teacherAfterAdmin(page);
  await expect(metric(page,'Recorded Results')).toHaveText('2');
  await expect(metric(page,'Pass Rate')).toHaveText('50%');
  await openResults(page);
  await expect(table(page).getByRole('row').filter({has:page.getByRole('cell',{name:RAHUL,exact:true})}).getByRole('cell'))
    .toHaveText(makeRow(RAHUL,DS,85,100,85,'A','PASS'));
  await expect(table(page).getByRole('row').filter({has:page.getByRole('cell',{name:PRIYA,exact:true})}).getByRole('cell'))
    .toHaveText(makeRow(PRIYA,DS,35,100,35,'F','FAIL'));
  await range(page,1,2,2);
});

test('reflects an actual admin correction across the pass threshold without duplicating a result',async({page})=>{
  await openAdminEditor(page,{exams:EXAMS,results:[BASE[1]]});
  await expect(marks(page,PRIYA)).toHaveValue('0');
  await marks(page,PRIYA).fill('40');
  await saveAdminResults(page);
  await teacherAfterAdmin(page);
  await expect(metric(page,'Recorded Results')).toHaveText('1');
  await expect(metric(page,'Pass Rate')).toHaveText('100%');
  await openResults(page);
  await rows(page,[makeRow(PRIYA,DS,40,100,40,'D','PASS')]);
  await range(page,1,1,1);
});

test('shows actual admin-calculated rounded percentages for a non-100-mark exam',async({page})=>{
  await openAdminEditor(page,{exams:EXAMS},'EX-ALGO');
  await marks(page,RAHUL).fill('61');
  await saveAdminResults(page);
  await teacherAfterAdmin(page);
  await openResults(page);
  await rows(page,[makeRow(RAHUL,ALGO,61,75,81.33,'A','PASS')]);
});

test('removes an actual admin-deleted result and resets dashboard pass rate when none remain',async({page})=>{
  await openAdminEditor(page,{exams:EXAMS,results:[BASE[0]]});
  await adminRow(page,RAHUL).getByRole('button',{name:'Delete result',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Delete Result',exact:true});
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Delete',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(marks(page,RAHUL)).toHaveValue('');
  await teacherAfterAdmin(page);
  await expect(metric(page,'Recorded Results')).toHaveText('0');
  await expect(metric(page,'Pass Rate')).toHaveText('N/A');
  await openResults(page);
  await rows(page,[]);
  await range(page,0,0,0);
});

test('shows initial loading state until result data resolves', async ({ teacherPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'results') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseResultE2E: () => {
      teacherPortalService.getResources = original;
      release();
    } });
  });
  await navigateTo(page, 'TEACHER', 'Results');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseResultE2E?: () => void }).__releaseResultE2E?.());
  await ready(page);
  await rows(page, BASE_ROWS);
});

test('shows an initial service error and recovers via Try Again', async ({ teacherPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'results') throw new Error('Synthetic result service failure');
      return original(resource);
    };
    Object.assign(window, { __restoreResultE2E: () => { teacherPortalService.getResources = original; } });
  });
  await navigateTo(page, 'TEACHER', 'Results');
  await expect(errorState(page)).toContainText('Synthetic result service failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreResultE2E?: () => void }).__restoreResultE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again' }).click();
  await ready(page);
  await rows(page, BASE_ROWS);
});

test('supports navigation and search on a 390px mobile viewport without document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await search(page).fill('Algorithms');
  await rows(page, [BASE_ROWS[2], BASE_ROWS[3]]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    try { await teacherPortalService.getResources('results'); return null; }
    catch (e) {
      const error = e as { code: string; statusCode: number };
      return { code: error.code, statusCode: error.statusCode };
    }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}

for (const state of ['INACTIVE', 'MISSING'] as const) {
  test(`denies result data for a linked teacher profile that is ${state.toLowerCase()}`, async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { teacherState: state });
    await signIn(page, 'TEACHER');
    await navigateTo(page, 'TEACHER', 'Results');
    await expect(errorState(page)).toContainText('No active teacher profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}

test('redirects anonymous route access and rejects direct mock service calls', async ({ page }) => {
  await page.goto(ROUTES.TEACHER.RESULTS);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});

test('denies ADMIN access to the teacher result route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.RESULTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});

test('denies STUDENT access to the teacher result route and mock service', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.RESULTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
