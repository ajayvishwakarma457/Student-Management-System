import {
  useNavigate,
  useParams,
} from 'react-router-dom';

import { PageHeader } from
  '../../../components/common/PageHeader';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import TeacherForm from
  '../components/TeacherForm';

import {
  useTeacher,
  useUpdateTeacher,
} from '../hooks/useTeachers';

export default function EditTeacherPage() {
  const { id = '' } = useParams();

  const navigate = useNavigate();

  const query = useTeacher(id);

  const mutation = useUpdateTeacher();

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (!query.data) {
    return (
      <ErrorState
        title="Teacher unavailable"
        message="Unable to load teacher details."
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const teacher = query.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Teacher"
        description="Update teacher information."
      />

      <TeacherForm
        key={teacher.id}

        defaultValues={{
          employeeCode: teacher.employeeCode,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          email: teacher.email,
          phone: teacher.phone,
          qualification: teacher.qualification,
          specialization: teacher.specialization,
        }}

        submitting={mutation.isPending}

        onSubmit={async (values) => {
          await mutation.mutateAsync({
            id,
            input: values,
          });

          navigate(`/admin/teachers/${id}`);
        }}

        onCancel={() =>
          navigate(`/admin/teachers/${id}`)
        }
      />
    </div>
  );
}