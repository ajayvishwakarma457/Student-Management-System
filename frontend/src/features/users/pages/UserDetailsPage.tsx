import {
  useNavigate,
  useParams,
} from 'react-router-dom';

import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import { PageHeader } from '../../../components/common/PageHeader';

import PageLoader from '../../../components/common/PageLoader';

import { ErrorState } from '../../../components/common/ErrorState';

import { useAuthStore } from '../../../stores';

import { useUser } from '../hooks/useUsers';

export default function UserDetailsPage() {
  const { id = '' } = useParams();

  const navigate = useNavigate();

  const currentUser = useAuthStore(
    (state) => state.user
  );

  const userQuery = useUser(id);

  if (userQuery.isLoading) {
    return <PageLoader />;
  }

  if (!userQuery.data) {
    return (
      <ErrorState
        title="User unavailable"
        message="Unable to retrieve user details."
        onRetry={() => {
          void userQuery.refetch();
        }}
      />
    );
  }

  const user = userQuery.data;

  const protectedUser =
    user.id === 'mock-admin' ||
    user.id === currentUser?.id ||
    user.email === currentUser?.email;

  const details = [
    { label: 'User ID', value: user.id },
    { label: 'Full Name', value: user.name },
    { label: 'Email Address', value: user.email },
    { label: 'Role', value: user.role },
    {
      label: 'Created At',
      value: new Date(user.createdAt)
        .toLocaleString('en-IN'),
    },
    {
      label: 'Updated At',
      value: new Date(user.updatedAt)
        .toLocaleString('en-IN'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Details"
        description="View user account information."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              navigate('/admin/users')
            }
          >
            Back
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar
              name={user.name}
              className="size-16"
            />

            <div>
              <h2 className="text-xl font-semibold">
                {user.name}
              </h2>

              <p className="text-sm text-muted">
                {user.email}
              </p>

              <Badge
                variant={
                  user.isActive
                    ? 'success'
                    : 'danger'
                }
              >
                {user.isActive
                  ? 'Active'
                  : 'Inactive'}
              </Badge>
            </div>
          </div>

          <dl className="grid gap-6 border-t pt-6 sm:grid-cols-2">
            {details.map((item) => (
              <div key={item.label}>
                <dt className="text-sm text-muted">
                  {item.label}
                </dt>

                <dd className="mt-1 break-all font-medium">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <Button
            disabled={protectedUser}
            onClick={() =>
              navigate(`/admin/users/${id}/edit`)
            }
          >
            Edit User
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}