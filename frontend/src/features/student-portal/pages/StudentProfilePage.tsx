import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '../../../components/ui';

import { PageHeader } from
  '../../../components/common/PageHeader';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import { useStudentProfile } from
  '../hooks/useStudentPortal';

export default function StudentProfilePage() {
  const query = useStudentProfile();

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Unable to load student profile"
        message={query.error?.message}

        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const profile = query.data;

  const fields = [
    {
      label: 'Student ID',
      value: profile.id,
    },
    {
      label: 'Full Name',
      value: profile.name,
    },
    {
      label: 'Roll Number',
      value: profile.rollNumber,
    },
    {
      label: 'Account Email',
      value: profile.email,
    },
    {
      label: 'Role',
      value: 'STUDENT',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View your personal account information."
      />

      <Card>
        <CardContent>
          <div className="flex items-center gap-4">
            <Avatar
              name={profile.name}
              className="h-20 w-20 text-2xl"
            />

            <div>
              <h2 className="text-xl font-bold">
                {profile.name}
              </h2>

              <p className="text-sm text-muted">
                {profile.rollNumber}
              </p>

              <Badge variant="success">
                {profile.status}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Personal Information
          </CardTitle>
        </CardHeader>

        <CardContent>
          <dl className="grid gap-6 sm:grid-cols-2">
            {fields.map((field) => (
              <div key={field.label}>
                <dt className="text-sm text-muted">
                  {field.label}
                </dt>

                <dd className="mt-1 font-medium">
                  {field.value}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}