import { useNavigate } from 'react-router-dom';

import { PageHeader } from
  '../../../components/common/PageHeader';

import StudentForm from '../components/StudentForm';

import { useCreateStudent } from '../hooks/useStudents';

export default function CreateStudentPage() {
  const navigate = useNavigate();
  const mutation = useCreateStudent();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Student"
        description="Register a new student."
      />

      <StudentForm
        submitting={mutation.isPending}
        onSubmit={async (values) => {
          const student = await mutation.mutateAsync(values);

          navigate(`/admin/students/${student.id}`);
        }}
        onCancel={() => navigate('/admin/students')}
      />
    </div>
  );
}