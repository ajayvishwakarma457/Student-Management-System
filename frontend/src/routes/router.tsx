import { lazy, Suspense } from 'react';

import {
  createBrowserRouter,
  Navigate,
  Outlet,
} from 'react-router-dom';

import { ROLES } from '../constants/roles';
import { ROUTES } from '../constants/routes';

import ProtectedRoute from './ProtectedRoute';
import PublicRoute from './PublicRoute';
import RoleGuard from './RoleGuard';
import RoleRedirect from './RoleRedirect';

import AdminLayout from '../layouts/AdminLayout';
import TeacherLayout from '../layouts/TeacherLayout';
import StudentLayout from '../layouts/StudentLayout';

import PageLoader from '../components/common/PageLoader';

import RouteErrorPage from '../pages/RouteErrorPage';

const LoginPage = lazy(
  () => import('../features/auth/pages/LoginPage')
);

const DashboardPage = lazy(
  () => import('../features/dashboard/pages/DashboardPage')
);

const UnauthorizedPage = lazy(
  () => import('../pages/UnauthorizedPage')
);

const NotFoundPage = lazy(
  () => import('../pages/NotFoundPage')
);

// User Management
const UserListPage = lazy(
  () => import('../features/users/pages/UserListPage')
);

const CreateUserPage = lazy(
  () => import('../features/users/pages/CreateUserPage')
);

const EditUserPage = lazy(
  () => import('../features/users/pages/EditUserPage')
);

const UserDetailsPage = lazy(
  () => import('../features/users/pages/UserDetailsPage')
);

const StudentListPage = lazy(
  () => import('../features/students/pages/StudentListPage')
);

const CreateStudentPage = lazy(
  () => import('../features/students/pages/CreateStudentPage')
);

const EditStudentPage = lazy(
  () => import('../features/students/pages/EditStudentPage')
);

const StudentDetailsPage = lazy(
  () => import('../features/students/pages/StudentDetailsPage')
);

const StudentProfilePage = lazy(
  () => import('../features/student-profiles/pages/StudentProfilePage')
);

const TeacherListPage = lazy(
  () => import('../features/teachers/pages/TeacherListPage')
);

const CreateTeacherPage = lazy(
  () => import('../features/teachers/pages/CreateTeacherPage')
);

const EditTeacherPage = lazy(
  () => import('../features/teachers/pages/EditTeacherPage')
);

const TeacherDetailsPage = lazy(
  () => import('../features/teachers/pages/TeacherDetailsPage')
);

const CourseListPage = lazy(
  () => import(
    '../features/courses/pages/CourseListPage'
  )
);

const SubjectListPage = lazy(
  () => import(
    '../features/subjects/pages/SubjectListPage'
  )
);

const EnrollmentListPage = lazy(
  () => import(
    '../features/enrollments/pages/EnrollmentListPage'
  )
);

const AttendanceListPage = lazy(
  () => import(
    '../features/attendance/pages/AttendanceListPage'
  )
);

const ExamListPage = lazy(
  () => import(
    '../features/exams/pages/ExamListPage'
  )
);

const ResultListPage = lazy(
  () => import(
    '../features/results/pages/ResultListPage'
  )
);

const TeacherDashboardPage = lazy(
  () => import(
    '../features/teacher-portal/pages/TeacherDashboardPage'
  )
);

const TeacherCoursesPage = lazy(
  () => import(
    '../features/teacher-portal/pages/TeacherCoursesPage'
  )
);

const TeacherStudentsPage = lazy(
  () => import(
    '../features/teacher-portal/pages/TeacherStudentsPage'
  )
);

const TeacherAttendancePage = lazy(
  () => import(
    '../features/teacher-portal/pages/TeacherAttendancePage'
  )
);

const TeacherExamsPage = lazy(
  () => import(
    '../features/teacher-portal/pages/TeacherExamsPage'
  )
);

const TeacherResultsPage = lazy(
  () => import(
    '../features/teacher-portal/pages/TeacherResultsPage'
  )
);

const StudentDashboardPage = lazy(
  () => import(
    '../features/student-portal/pages/StudentDashboardPage'
  )
);

const StudentCoursesPage = lazy(
  () => import(
    '../features/student-portal/pages/StudentCoursesPage'
  )
);

const StudentAttendancePage = lazy(
  () => import(
    '../features/student-portal/pages/StudentAttendancePage'
  )
);

const StudentExamsPage = lazy(
  () => import(
    '../features/student-portal/pages/StudentExamsPage'
  )
);

const StudentResultsPage = lazy(
  () => import(
    '../features/student-portal/pages/StudentResultsPage'
  )
);

const StudentPortalProfilePage = lazy(
  () => import(
    '../features/student-portal/pages/StudentProfilePage'
  )
);

const AuditLogListPage = lazy(
  () => import(
    '../features/audit-logs/pages/AuditLogListPage'
  )
);


function RootLayout() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Outlet />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: ROUTES.HOME,

    element: <RootLayout />,

    errorElement: <RouteErrorPage />,

    children: [
      {
        index: true,
        element: <RoleRedirect />,
      },

      // Public routes
      {
        element: <PublicRoute />,

        children: [
          {
            path: ROUTES.LOGIN,
            element: <LoginPage />,
          },
        ],
      },

      // Protected routes
      {
        element: <ProtectedRoute />,

        children: [
          // Admin portal
          {
            path: ROUTES.ADMIN.ROOT,

            element: (
              <RoleGuard
                allowedRoles={[ROLES.ADMIN]}
              />
            ),

            children: [
              {
                element: <AdminLayout />,

                children: [
                  {
                    index: true,
                    element: (
                      <Navigate
                        to="dashboard"
                        replace
                      />
                    ),
                  },

                  {
                    path: 'dashboard',
                    element: <DashboardPage />,
                  },

                  // User Management
                  {
                    path: 'users',

                    children: [
                      {
                        index: true,
                        element: <UserListPage />,
                      },

                      {
                        path: 'create',
                        element: <CreateUserPage />,
                      },

                      {
                        path: ':id',
                        element: <UserDetailsPage />,
                      },

                      {
                        path: ':id/edit',
                        element: <EditUserPage />,
                      },
                    ],
                  },

                  {
                    path: 'students',

                    children: [
                      {
                        index: true,
                        element: <StudentListPage />,
                      },
                      {
                        path: 'create',
                        element: <CreateStudentPage />,
                      },
                      {
                        path: ':id',
                        element: <StudentDetailsPage />,
                      },
                      {
                        path: ':id/edit',
                        element: <EditStudentPage />,
                      },
                      {
                        path: ':id/profile',
                        element: <StudentProfilePage />,
                      },
                    ],
                  },

                  {
                    path: 'teachers',

                    children: [
                      {
                        index: true,
                        element: <TeacherListPage />,
                      },
                      {
                        path: 'create',
                        element: <CreateTeacherPage />,
                      },
                      {
                        path: ':id',
                        element: <TeacherDetailsPage />,
                      },
                      {
                        path: ':id/edit',
                        element: <EditTeacherPage />,
                      },
                    ],
                  },

                  {
                    path: 'courses',
                    element: <CourseListPage />,
                  },
                  {
                    path: 'subjects',
                    element: <SubjectListPage />,
                  },

                  {
                    path: 'enrollments',
                    element: <EnrollmentListPage />,
                  },

                  {
                    path: 'attendance',
                    element: <AttendanceListPage />,
                  },

                  {
                    path: 'exams',
                    element: <ExamListPage />,
                  },

                  {
                    path: 'results',
                    element: <ResultListPage />,
                  },

                  {
                    path: 'audit-logs',
                    element: <AuditLogListPage />,
                  },

                ],
              },
            ],
          },

          // Teacher portal
       {
  path: ROUTES.TEACHER.ROOT,

  element: (
    <RoleGuard allowedRoles={[ROLES.TEACHER]} />
  ),

  children: [
    {
      element: <TeacherLayout />,

      children: [
        {
          index: true,
          element: <Navigate to="dashboard" replace />,
        },
        {
          path: 'dashboard',
          element: <TeacherDashboardPage />,
        },
        {
          path: 'courses',
          element: <TeacherCoursesPage />,
        },
        {
          path: 'students',
          element: <TeacherStudentsPage />,
        },
        {
          path: 'attendance',
          element: <TeacherAttendancePage />,
        },
        {
          path: 'exams',
          element: <TeacherExamsPage />,
        },
        {
          path: 'results',
          element: <TeacherResultsPage />,
        },
      ],
    },
  ],
},

          // Student portal
          {
  path: ROUTES.STUDENT.ROOT,

  element: (
    <RoleGuard allowedRoles={[ROLES.STUDENT]} />
  ),

  children: [
    {
      element: <StudentLayout />,

      children: [
        {
          index: true,
          element: <Navigate to="dashboard" replace />,
        },
        {
          path: 'dashboard',
          element: <StudentDashboardPage />,
        },
        {
          path: 'courses',
          element: <StudentCoursesPage />,
        },
        {
          path: 'attendance',
          element: <StudentAttendancePage />,
        },
        {
          path: 'exams',
          element: <StudentExamsPage />,
        },
        {
          path: 'results',
          element: <StudentResultsPage />,
        },
        {
          path: 'profile',
          element: <StudentPortalProfilePage />,
        },
      ],
    },
  ],
},
        ],
      },

      // Unauthorized page
      {
        path: ROUTES.UNAUTHORIZED,
        element: <UnauthorizedPage />,
      },

      // Development-only component preview
      ...(import.meta.env.DEV
        ? [
            {
              path: '/components-preview',

              lazy: async () => {
                const module = await import(
                  '../pages/ComponentPreviewPage'
                );

                return {
                  Component: module.default,
                };
              },
            },
          ]
        : []),

      // Not found page
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);