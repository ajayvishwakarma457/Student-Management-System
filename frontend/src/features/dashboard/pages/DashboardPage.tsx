import { lazy, Suspense } from 'react';

import { useAuthStore } from '../../../stores';

import { ROLES } from '../../../constants/roles';

import { PageHeader } from '../../../components/common/PageHeader';

import {
  Card,
  CardContent,
} from '../../../components/ui';

import PageLoader from '../../../components/common/PageLoader';

const AdminDashboardPage = lazy(
  () => import('./AdminDashboardPage')
);

export default function DashboardPage() {
  const user = useAuthStore(
    (state) => state.user
  );

  if (!user) {
    return null;
  }

  if (user.role === ROLES.ADMIN) {
    return (
      <Suspense fallback={<PageLoader />}>
        <AdminDashboardPage />
      </Suspense>
    );
  }

  const title =
    user.role === ROLES.TEACHER
      ? 'Teacher Dashboard'
      : 'Student Dashboard';

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={`Welcome back, ${user.name}.`}
      />

      <Card>
        <CardContent>
          <p className="text-sm text-muted">
            Your dashboard will be implemented in
            the upcoming portal development steps.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}