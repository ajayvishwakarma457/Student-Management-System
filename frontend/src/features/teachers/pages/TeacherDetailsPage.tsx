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

import { PageHeader } from
  '../../../components/common/PageHeader';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import { useTeacher } from
  '../hooks/useTeachers';

export default function TeacherDetailsPage() {
  const { id = '' } = useParams();

  const navigate = useNavigate();

  const query = useTeacher(id);

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (!query.data) {
    return (
      <ErrorState
        title="Teacher unavailable"
        message="Unable to retrieve teacher details."
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const teacher = query.data;

  const name =
    `${teacher.firstName} ${teacher.lastName}`;

  const details = [
    {
      label: 'Teacher ID',
      value: teacher.id,
    },
    {
      label: 'Employee Code',
      value: teacher.employeeCode,
    },
    {
      label: 'Full Name',
      value: name,
    },
    {
      label: 'Email Address',
      value: teacher.email,
    },
    {
      label: 'Phone Number',
      value: teacher.phone,
    },
    {
      label: 'Qualification',
      value: teacher.qualification,
    },
    {
      label: 'Specialization',
      value: teacher.specialization,
    },
    {
      label: 'Created At',
      value: new Date(teacher.createdAt)
        .toLocaleString('en-IN'),
    },
    {
      label: 'Updated At',
      value: new Date(teacher.updatedAt)
        .toLocaleString('en-IN'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Details"
        description="View faculty information."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              navigate('/admin/teachers')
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
              name={name}
              className="size-16"
            />

            <div>
              <h2 className="text-xl font-semibold">
                {name}
              </h2>

              <p className="text-sm text-muted">
                {teacher.specialization}
              </p>

              <Badge variant={
                teacher.status === 'ACTIVE'
                  ? 'success'
                  : 'danger'
              }>
                {teacher.status}
              </Badge>
            </div>
          </div>

          <dl className="grid gap-6 border-t pt-6 sm:grid-cols-2">
            {details.map((item) => (
              <div key={item.label}>
                <dt className="text-sm text-muted">
                  {item.label}
                </dt>

                <dd className="mt-1 break-words font-medium">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <Button
            onClick={() =>
              navigate(`/admin/teachers/${id}/edit`)
            }
          >
            Edit Teacher
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">
            Assigned Courses
          </h2>

          <p className="text-sm text-muted">
            Course assignments will be available
            after Course Management is implemented.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}