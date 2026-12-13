import StudentResourcePage from
  '../components/StudentResourcePage';

export default function StudentAttendancePage() {
  return (
    <StudentResourcePage
      resource="attendance"
      title="My Attendance"
      description="View your personal attendance records."
    />
  );
}