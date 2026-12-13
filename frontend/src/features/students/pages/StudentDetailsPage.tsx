import { useNavigate, useParams } from 'react-router-dom';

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

import { useStudent } from '../hooks/useStudents';

import { useStudentProfile } from
  '../../student-profiles/hooks/useStudentProfiles';

export default function StudentDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const studentQuery = useStudent(id);
  const profileQuery = useStudentProfile(id);

  if (studentQuery.isLoading) {
    return <PageLoader />;
  }

  if (!studentQuery.data) {
    return (
      <ErrorState
        title="Student unavailable"
        message="Unable to retrieve student."
      />
    );
  }

  const student = studentQuery.data;
  const name = `${student.firstName} ${student.lastName}`;

  const details = [
    { label: 'Student ID', value: student.id },
    { label: 'Full Name', value: name },
    { label: 'Email', value: student.email },
    { label: 'Roll Number', value: student.rollNumber },
    {
      label: 'Registered At',
      value: new Date(student.createdAt)
        .toLocaleString('en-IN'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Details"
        description="View student information."
        actions={
          <Button
            variant="outline"
            onClick={() => navigate('/admin/students')}
          >
            Back
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar name={name} className="size-16" />

            <div>
              <h2 className="text-xl font-semibold">
                {name}
              </h2>

              <p className="text-muted">
                {student.email}
              </p>

              <Badge variant={
                student.status === 'ACTIVE'
                  ? 'success'
                  : 'danger'
              }>
                {student.status}
              </Badge>
            </div>
          </div>

          <dl className="grid gap-5 border-t pt-5 sm:grid-cols-2">
            {details.map((item) => (
              <div key={item.label}>
                <dt className="text-sm text-muted">
                  {item.label}
                </dt>

                <dd className="break-all font-medium">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <Button onClick={() =>
            navigate(`/admin/students/${id}/edit`)
          }>
            Edit Student
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <h2 className="font-semibold">
            Student Profile
          </h2>

          {profileQuery.isPending ? (
            <p>Loading profile...</p>
          ) : profileQuery.isError ? (
            <p role="alert" className="text-danger">
              Unable to retrieve profile.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted">
                {profileQuery.data
                  ? 'Student profile is available.'
                  : 'Student profile has not been created.'}
              </p>

              <Button onClick={() =>
                navigate(`/admin/students/${id}/profile`)
              }>
                {profileQuery.data
                  ? 'View Profile'
                  : 'Create Profile'}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}