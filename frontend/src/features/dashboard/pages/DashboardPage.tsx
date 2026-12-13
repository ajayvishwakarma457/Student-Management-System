import { useAuthStore } from '../../../stores';

export default function DashboardPage() {
  const user = useAuthStore(
    (state) => state.user
  );

  return (
    <section className="rounded-card border bg-surface p-6 shadow-card">

      <h2 className="text-2xl font-bold">
        {user?.role} Dashboard
      </h2>

      <p className="mt-2 text-muted">
        Welcome, {user?.name}.
      </p>

      <p className="mt-4 text-sm">
        Your role-based portal is working.
      </p>

    </section>
  );
}