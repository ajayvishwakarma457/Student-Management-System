import { LoaderCircle } from 'lucide-react';

export default function PageLoader() {
  return (
    <div
      role="status"
      className="flex min-h-[300px] flex-col items-center justify-center gap-3"
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-9 animate-spin text-primary-600"
      />

      <p className="text-sm text-muted">
        Loading page...
      </p>
    </div>
  );
}