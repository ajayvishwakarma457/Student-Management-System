import {
  Link,
  isRouteErrorResponse,
  useRouteError,
} from 'react-router-dom';

import { AlertTriangle } from 'lucide-react';

import { ROUTES } from '../constants/routes';

export default function RouteErrorPage() {
  const error = useRouteError();

  const status = isRouteErrorResponse(error)
    ? error.status
    : 500;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">

      <AlertTriangle
        className="size-16 text-warning"
      />

      <h1 className="text-4xl font-bold">
        {status}
      </h1>

      <h2 className="text-2xl font-semibold">
        Something went wrong
      </h2>

      <p className="text-muted">
        Unable to display this page.
      </p>

      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-button bg-primary-600 px-5 py-3 text-white"
      >
        Reload Page
      </button>

      <Link
        to={ROUTES.HOME}
        className="text-primary-600"
      >
        Back to Home
      </Link>

    </main>
  );
}