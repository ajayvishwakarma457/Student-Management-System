import { useNavigate } from 'react-router-dom';

import { PageHeader } from
  '../../../components/common/PageHeader';

import TeacherForm from
  '../components/TeacherForm';

import { useCreateTeacher } from
  '../hooks/useTeachers';

export default function CreateTeacherPage() {
  const navigate = useNavigate();

  const mutation = useCreateTeacher();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Teacher"
        description="Register a new faculty member."
      />

      <TeacherForm
        submitting={mutation.isPending}

        onSubmit={async (values) => {
          const teacher =
            await mutation.mutateAsync(values);

          navigate(`/admin/teachers/${teacher.id}`);
        }}

        onCancel={() =>
          navigate('/admin/teachers')
        }
      />
    </div>
  );
}