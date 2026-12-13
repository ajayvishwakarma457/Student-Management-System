import { useNavigate, useParams } from 'react-router-dom';

import { PageHeader } from
  '../../../components/common/PageHeader';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import StudentForm from '../components/StudentForm';

import {
  useStudent,
  useUpdateStudent,
} from '../hooks/useStudents';

export default function EditStudentPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const query = useStudent(id);
  const mutation = useUpdateStudent();

  if (query.isLoading) return <PageLoader />;

  if (!query.data) {
    return (
      <ErrorState
        title="Student unavailable"
        message="Unable to load student details."
        onRetry={() => { void query.refetch(); }}
      />
    );
  }

  const student = query.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Student"
        description="Update student information."
      />

      <StudentForm
        key={student.id}
        defaultValues={{
          firstName: student.firstName,
          lastName: student.lastName,
          email: student.email,
          rollNumber: student.rollNumber,
        }}
        submitting={mutation.isPending}
        onSubmit={async (values) => {
          await mutation.mutateAsync({
            id,
            input: values,
          });

          navigate(`/admin/students/${id}`);
        }}
        onCancel={() =>
          navigate(`/admin/students/${id}`)
        }
      />
    </div>
  );
}