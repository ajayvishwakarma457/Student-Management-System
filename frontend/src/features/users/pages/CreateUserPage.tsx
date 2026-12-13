import { useNavigate } from 'react-router-dom';

import { PageHeader } from '../../../components/common/PageHeader';

import UserForm from '../components/UserForm';

import { useCreateUser } from '../hooks/useUsers';

export default function CreateUserPage() {
  const navigate = useNavigate();

  const createUser = useCreateUser();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create User"
        description="Create a new system user."
      />

      <UserForm
        submitLabel="Create User"
        submitting={createUser.isPending}
        onSubmit={async (values) => {
          await createUser.mutateAsync(values);

          navigate('/admin/users');
        }}
        onCancel={() =>
          navigate('/admin/users')
        }
      />
    </div>
  );
}