import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

import { ROUTES } from '../constants/routes';

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">

      <ShieldAlert
        className="size-16 text-danger"
      />

      <h1 className="text-6xl font-bold">
        403
      </h1>

      <h2 className="text-2xl font-semibold">
        Access Denied
      </h2>

      <p className="text-muted">
        You do not have permission to access this page.
      </p>

      <Link
        to={ROUTES.HOME}
        className="rounded-button bg-primary-600 px-5 py-3 text-white"
      >
        Back to Dashboard
      </Link>

    </main>
  );
}