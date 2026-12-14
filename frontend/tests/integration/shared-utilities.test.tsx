import '../utils/integration-setup';
import { describe, it, expect } from 'vitest';
import { screen, act } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../src/stores/auth.store';
import { queryClient } from '../../src/lib/query-client';
import { studentRepository } from '../../src/mocks/student.repository';
import { renderWithProviders } from '../utils/render-with-providers';
import { loginAs } from '../utils/test-auth';
import { resetTestData } from '../utils/reset-test-data';
import { createTestQueryClient } from '../utils/create-test-query-client';

describe('Shared integration utilities', () => {
  it('renders with memory routing and the shared test cache', () => {
    function Probe() {
      const location = useLocation();
      const client = useQueryClient();
      return <p>{location.pathname}: {client === queryClient ? 'shared' : 'different'}</p>;
    }
    renderWithProviders(<Probe />, { route: '/admin/students' });
    expect(screen.getByText('/admin/students: shared')).toBeInTheDocument();
  });
  it.each(['ADMIN', 'TEACHER', 'STUDENT'] as const)('establishes a %s session', async (role) => {
    await loginAs(role);
    expect(useAuthStore.getState().user?.role).toBe(role);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });
  it('clears the rendered query cache on logout', async () => {
    await loginAs('ADMIN');
    const rendered = renderWithProviders(<p>Dashboard</p>);
    rendered.queryClient.setQueryData(['test'], ['record']);
    await act(async () => { await useAuthStore.getState().logout(); });
    expect(rendered.queryClient.getQueryData(['test'])).toBeUndefined();
  });
  it('restores modified repository data', () => {
    const original = structuredClone(studentRepository.students);
    studentRepository.students.splice(0);
    resetTestData();
    expect(studentRepository.students).toEqual(original);
  });
  it('creates independent query clients', () => {
    const first = createTestQueryClient();
    const second = createTestQueryClient();
    first.setQueryData(['test'], 'value');
    expect(second.getQueryData(['test'])).toBeUndefined();
    first.clear(); second.clear();
  });
});
