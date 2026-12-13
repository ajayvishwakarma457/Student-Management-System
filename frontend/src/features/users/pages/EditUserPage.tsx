import {
  useNavigate,
  useParams,
} from 'react-router-dom';

import { PageHeader } from '../../../components/common/PageHeader';

import PageLoader from '../../../components/common/PageLoader';

import { ErrorState } from '../../../components/common/ErrorState';

import { useAuthStore } from '../../../stores';

import UserForm from '../components/UserForm';

import {
  useUser,
  useUpdateUser,
} from '../hooks/useUsers';

export default function EditUserPage() {
  const { id = '' } = useParams();

  const navigate = useNavigate();

  const currentUser = useAuthStore(
    (state) => state.user
  );

  const userQuery = useUser(id);

  const updateUser = useUpdateUser();

  if (userQuery.isLoading) {
    return <PageLoader />;
  }

  if (!userQuery.data) {
    return (
      <ErrorState
        title="Unable to load user"
        message="The requested user is unavailable."
        onRetry={() => {
          void userQuery.refetch();
        }}
      />
    );
  }

  const user = userQuery.data;

  if (
    user.id === 'mock-admin' ||
    user.id === currentUser?.id ||
    user.email === currentUser?.email
  ) {
    return (
      <ErrorState
        title="Account protected"
        message="This administrator account cannot be modified."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit User"
        description={`Update ${user.name}.`}
      />

      <UserForm
        key={user.id}
        defaultValues={{
          name: user.name,
          email: user.email,
          role: user.role,
        }}
        submitLabel="Update User"
        submitting={updateUser.isPending}
        onSubmit={async (values) => {
          await updateUser.mutateAsync({
            id,
            input: values,
          });

          navigate('/admin/users');
        }}
        onCancel={() =>
          navigate('/admin/users')
        }
      />
    </div>
  );
}