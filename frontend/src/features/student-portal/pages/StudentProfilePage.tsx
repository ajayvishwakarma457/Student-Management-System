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

import { EmptyState } from
  '../../../components/common/EmptyState';

import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';

import {
  useStudentBasicProfile,
  useStudentDetailedProfile,
} from '../hooks/useStudentPortal';

// ============================================
// Date Formatter
// ============================================

const dateFormatter = new Intl.DateTimeFormat(
  'en-IN',
  {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }
);

function formatDate(value?: string): string {
  if (!value) {
    return '—';
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? '—'
    : dateFormatter.format(date);
}

// ============================================
// Profile Fields
// ============================================

interface ProfileField {
  label: string;
  value?: string | null;
}

function ProfileFields({
  fields,
}: {
  fields: ProfileField[];
}) {
  return (
    <dl className="grid gap-6 sm:grid-cols-2">
      {fields.map((field) => (
        <div key={field.label} className="min-w-0">
          <dt className="text-sm text-muted">
            {field.label}
          </dt>

          <dd className="mt-1 break-words font-medium">
            {field.value?.trim() || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// ============================================
// Student Profile Page
// ============================================

export default function StudentProfilePage() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const basicQuery = useStudentBasicProfile();

  const detailedQuery =
    useStudentDetailedProfile();

  const canAccess =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.STUDENT &&
    Boolean(user.id);

  // Authentication and role protection

  if (!canAccess) {
    return (
      <ErrorState
        title="Student access required"
        message="An authenticated student account is required."
      />
    );
  }

  // Basic profile loading

  if (basicQuery.isPending) {
    return <PageLoader />;
  }

  // Basic profile error

  if (basicQuery.isError || !basicQuery.data) {
    return (
      <ErrorState
        title="Unable to load student profile"
        message={basicQuery.error?.message}
        onRetry={() => {
          void basicQuery.refetch();
        }}
      />
    );
  }

  const profile = basicQuery.data;

  const details = detailedQuery.data;

  const fullName =
    `${profile.firstName} ${profile.lastName}`.trim();

  // ============================================
  // Basic Information
  // ============================================

  const basicFields: ProfileField[] = [
    {
      label: 'Student Code',
      value: profile.studentCode,
    },
    {
      label: 'Full Name',
      value: fullName,
    },
    {
      label: 'Email Address',
      value: profile.email,
    },
    {
      label: 'Phone Number',
      value: profile.phone,
    },
    {
      label: 'Admission Date',
      value: formatDate(profile.admissionDate),
    },
    {
      label: 'Role',
      value: 'STUDENT',
    },
    {
      label: 'Status',
      value: profile.status,
    },
  ];

  return (
    <div className="space-y-6">

      <PageHeader
        title="My Profile"
        description="View your personal and academic account information."
      />

      {/* Profile Overview */}

      <Card>
        <CardContent>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar
              name={fullName}
              className="h-20 w-20 text-2xl"
            />

            <div className="min-w-0">
              <h2 className="break-words text-xl font-bold">
                {fullName}
              </h2>

              <p className="text-sm text-muted">
                {profile.studentCode}
              </p>

              <Badge
                className="mt-2"
                variant={
                  profile.status === 'ACTIVE'
                    ? 'success'
                    : 'danger'
                }
              >
                {profile.status}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Basic Information */}

      <Card>
        <CardHeader>
          <CardTitle>
            Basic Information
          </CardTitle>
        </CardHeader>

        <CardContent>
          <ProfileFields fields={basicFields} />
        </CardContent>
      </Card>

      {/* Detailed Profile */}

      {detailedQuery.isPending ? (
        <Card>
          <CardHeader>
            <CardTitle>
              Personal Information
            </CardTitle>
          </CardHeader>

          <CardContent>
            <PageLoader />
          </CardContent>
        </Card>
      ) : detailedQuery.isError ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load personal information"
              message={detailedQuery.error?.message}
              onRetry={() => {
                void detailedQuery.refetch();
              }}
            />
          </CardContent>
        </Card>
      ) : details &&
        details.studentId !== profile._id ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to verify personal information"
              onRetry={() => {
                void basicQuery.refetch();
                void detailedQuery.refetch();
              }}
            />
          </CardContent>
        </Card>
      ) : !details ? (
        <Card>
          <CardHeader>
            <CardTitle>
              Personal Information
            </CardTitle>
          </CardHeader>

          <CardContent>
            <EmptyState
              title="Detailed profile not available"
              description="Your additional personal information has not been recorded yet."
            />
          </CardContent>
        </Card>
      ) : (
        <>

          {/* Personal Information */}

          <Card>
            <CardHeader>
              <CardTitle>
                Personal Information
              </CardTitle>
            </CardHeader>

            <CardContent>
              <ProfileFields
                fields={[
                  {
                    label: 'Date of Birth',
                    value: formatDate(
                      details.dateOfBirth
                    ),
                  },
                  {
                    label: 'Gender',
                    value: details.gender,
                  },
                ]}
              />
            </CardContent>
          </Card>

          {/* Guardian Information */}

          <Card>
            <CardHeader>
              <CardTitle>
                Guardian Information
              </CardTitle>
            </CardHeader>

            <CardContent>
              <ProfileFields
                fields={[
                  {
                    label: 'Guardian Name',
                    value: details.guardianName,
                  },
                  {
                    label: 'Guardian Phone',
                    value: details.guardianPhone,
                  },
                ]}
              />
            </CardContent>
          </Card>

          {/* Address Information */}

          <Card>
            <CardHeader>
              <CardTitle>
                Address Information
              </CardTitle>
            </CardHeader>

            <CardContent>
              <ProfileFields
                fields={[
                  {
                    label: 'Street',
                    value: details.address?.street,
                  },
                  {
                    label: 'City',
                    value: details.address?.city,
                  },
                  {
                    label: 'State',
                    value: details.address?.state,
                  },
                  {
                    label: 'Country',
                    value: details.address?.country,
                  },
                  {
                    label: 'Postal Code',
                    value: details.address?.postalCode,
                  },
                ]}
              />
            </CardContent>
          </Card>

        </>
      )}
    </div>
  );
}