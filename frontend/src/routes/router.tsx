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

import PortalLayout from '../layouts/PortalLayout';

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
                element: <PortalLayout />,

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
                ],
              },
            ],
          },

          // Teacher portal
          {
            path: ROUTES.TEACHER.ROOT,

            element: (
              <RoleGuard
                allowedRoles={[ROLES.TEACHER]}
              />
            ),

            children: [
              {
                element: <PortalLayout />,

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
                ],
              },
            ],
          },

          // Student portal
          {
            path: ROUTES.STUDENT.ROOT,

            element: (
              <RoleGuard
                allowedRoles={[ROLES.STUDENT]}
              />
            ),

            children: [
              {
                element: <PortalLayout />,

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