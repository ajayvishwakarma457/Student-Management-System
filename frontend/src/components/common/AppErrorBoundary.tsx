
import {
  Component,
  type ErrorInfo,
  type ReactNode,
} from 'react';

import {
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class AppErrorBoundary extends Component<
  Props,
  State
> {
  state: State = {
    hasError: false,
  };

  static getDerivedStateFromError(): State {
    return {
      hasError: true,
    };
  }

  componentDidCatch(
    error: Error,
    info: ErrorInfo
  ): void {
    if (import.meta.env.DEV) {
      console.error(
        'Application rendering error:',
        error,
        info.componentStack
      );
    }

    // Future: production error monitoring.
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
          <div
            role="alert"
            className="w-full max-w-md rounded-card border bg-surface p-8 text-center shadow-card"
          >
            <AlertTriangle
              size={48}
              className="mx-auto text-danger"
            />

            <h1 className="mt-4 text-2xl font-bold">
              Something went wrong
            </h1>

            <p className="mt-3 text-muted">
              An unexpected application error occurred.
              Please reload the application.
            </p>

            <button
              type="button"
              className="mt-6 inline-flex items-center gap-2 rounded-button bg-primary-600 px-5 py-3 text-white"
              onClick={() => window.location.reload()}
            >
              <RefreshCw size={16} />
              Reload Application
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
