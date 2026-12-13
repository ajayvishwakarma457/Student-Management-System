import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';

import QueryProvider from './providers/QueryProvider';
import ThemeProvider from './providers/ThemeProvider';

import './styles/globals.css';

const rootElement =
  document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </QueryProvider>
  </StrictMode>
);