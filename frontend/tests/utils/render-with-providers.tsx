import type { ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../../src/lib/query-client';
import ThemeProvider from '../../src/providers/ThemeProvider';
import AuthProvider from '../../src/providers/AuthProvider';

export function renderWithProviders(ui: ReactElement, { route = '/' } = {}) {
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>
      <ThemeProvider><AuthProvider><MemoryRouter initialEntries={[route]}>
        {children}
      </MemoryRouter></AuthProvider></ThemeProvider>
    </QueryClientProvider>;
  }
  return { ...render(ui, { wrapper: Wrapper }), queryClient };
}
