import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';

import App from './App';

import QueryProvider from './providers/QueryProvider';
import ThemeProvider from './providers/ThemeProvider';
import AuthProvider from './providers/AuthProvider';
import AppErrorBoundary from './components/common/AppErrorBoundary';
import { reportWebVitals } from './utils/report-web-vitals';

import './styles/globals.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <QueryProvider>
        <ThemeProvider>
          <AuthProvider>
            <App />

            <Toaster
              position="top-right"
              richColors
              closeButton
              duration={4000}
            />
          </AuthProvider>
        </ThemeProvider>
      </QueryProvider>
    </AppErrorBoundary>
  </StrictMode>
);

if (import.meta.env.DEV) {
  reportWebVitals();
}