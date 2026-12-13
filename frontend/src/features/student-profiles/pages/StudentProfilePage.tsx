import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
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

import StudentProfileForm from
  '../components/StudentProfileForm';

import { useStudent } from
  '../../students/hooks/useStudents';

import {
  useStudentProfile,
  useCreateStudentProfile,
  useUpdateStudentProfile,
  useDeleteStudentProfile,
} from '../hooks/useStudentProfiles';

export default function StudentProfilePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const studentQuery = useStudent(id);
  const profileQuery = useStudentProfile(id);

  const createProfile = useCreateStudentProfile();
  const updateProfile = useUpdateStudentProfile();
  const deleteProfile = useDeleteStudentProfile();

  if (studentQuery.isLoading || profileQuery.isLoading) {
    return <PageLoader />;
  }

  if (
    !studentQuery.data ||
    profileQuery.isError ||
    profileQuery.data === undefined
  ) {
    return (
      <ErrorState
        title="Profile unavailable"
        message="Unable to load student profile."
      />
    );
  }

  const student = studentQuery.data;
  const profile = profileQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Profile"
        description={
          `${student.firstName} ${student.lastName}`
        }
        actions={
          <Button
            variant="outline"
            onClick={() =>
              navigate(`/admin/students/${id}`)
            }
          >
            Back
          </Button>
        }
      />

      {!profile || editing ? (
        <StudentProfileForm
          key={`${id}-${profile?.id ?? 'new'}`}
          defaultValues={profile ? {
            dateOfBirth: profile.dateOfBirth,
            gender: profile.gender,
            phone: profile.phone,
            address: profile.address,
            guardianName: profile.guardianName,
            guardianPhone: profile.guardianPhone,
          } : undefined}
          submitting={
            createProfile.isPending ||
            updateProfile.isPending
          }
          onSubmit={async (values) => {
            if (profile) {
              await updateProfile.mutateAsync({
                studentId: id,
                input: values,
              });
            } else {
              await createProfile.mutateAsync({
                studentId: id,
                input: values,
              });
            }

            setEditing(false);
          }}
          onCancel={() => {
            if (profile) {
              setEditing(false);
            } else {
              navigate(`/admin/students/${id}`);
            }
          }}
        />
      ) : (
        <Card>
          <CardContent className="space-y-6">
            <dl className="grid gap-6 sm:grid-cols-2">
              {[
                ['Date of Birth', profile.dateOfBirth],
                ['Gender', profile.gender],
                ['Phone', profile.phone],
                ['Address', profile.address],
                ['Guardian Name', profile.guardianName],
                ['Guardian Phone', profile.guardianPhone],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted">
                    {label}
                  </dt>

                  <dd className="break-words font-medium">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="flex gap-3 border-t pt-5">
              <Button
                disabled={deleteProfile.isPending}
                onClick={() => {
                  setConfirmDelete(false);
                  setEditing(true);
                }}
              >
                Edit Profile
              </Button>

              <Button
                variant="outline"
                className="text-danger"
                disabled={deleteProfile.isPending}
                onClick={() => setConfirmDelete(true)}
              >
                Delete Profile
              </Button>
            </div>

            {confirmDelete && (
              <div className="space-y-3 rounded-lg border p-4">
                <p>Are you sure you want to delete this profile?</p>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    disabled={deleteProfile.isPending}
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>

                  <Button
                    loading={deleteProfile.isPending}
                    disabled={deleteProfile.isPending}
                    onClick={async () => {
                      try {
                        await deleteProfile.mutateAsync(id);
                        setConfirmDelete(false);
                      } catch {
                        // Error handled by mutation hook.
                      }
                    }}
                  >
                    Confirm Delete
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}