import { Link } from 'react-router-dom';
import { FileQuestion } from 'lucide-react';

import { ROUTES } from '../constants/routes';

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">

      <FileQuestion
        className="size-16 text-muted"
      />

      <h1 className="text-6xl font-bold">
        404
      </h1>

      <h2 className="text-2xl font-semibold">
        Page Not Found
      </h2>

      <p className="text-muted">
        The requested page does not exist.
      </p>

      <Link
        to={ROUTES.HOME}
        className="rounded-button bg-primary-600 px-5 py-3 text-white"
      >
        Back to Home
      </Link>

    </main>
  );
}