import StudentResourcePage from
  '../components/StudentResourcePage';

export default function StudentCoursesPage() {
  return (
    <StudentResourcePage
      resource="courses"
      title="My Courses"
      description="View your course enrollments."
    />
  );
}