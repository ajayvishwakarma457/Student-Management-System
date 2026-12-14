import '../utils/integration-setup';
import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route, useLocation } from 'react-router-dom';
import { renderWithProviders } from '../utils/render-with-providers';
import { loginAs } from '../utils/test-auth';
import LoginPage from '../../src/features/auth/pages/LoginPage';
import UserMenu from '../../src/layouts/components/UserMenu';
import PublicRoute from '../../src/routes/PublicRoute';
import ProtectedRoute from '../../src/routes/ProtectedRoute';
import { useAuthStore } from '../../src/stores';
import { queryClient } from '../../src/lib/query-client';
import { authApi } from '../../src/features/auth/api/auth.api';
import { MOCK_PASSWORD } from '../../src/mocks/auth.mock';

function Dashboard() {
  const { pathname } = useLocation();
  return <><h1>{pathname}</h1><UserMenu /></>;
}
function renderWorkflow(route = '/login') {
  return renderWithProviders(<Routes>
    <Route element={<PublicRoute />}><Route path="/login" element={<LoginPage />} /></Route>
    <Route element={<ProtectedRoute />}>
      <Route path="/admin/dashboard" element={<Dashboard />} />
      <Route path="/teacher/dashboard" element={<Dashboard />} />
      <Route path="/student/dashboard" element={<Dashboard />} />
    </Route>
  </Routes>, { route });
}
const email = () => screen.getByLabelText('Email address');
const password = () => screen.getByLabelText('Password');
const submit = () => screen.getByRole('button', { name: 'Sign In' });
const state = () => useAuthStore.getState();

describe('Authentication workflow', () => {
  it('renders login fields', () => {
    renderWorkflow();
    expect(email()).toBeInTheDocument();
    expect(password()).toBeInTheDocument();
    expect(submit()).toBeEnabled();
  });
  it('rejects empty credentials', async () => {
    renderWorkflow();
    await userEvent.setup().click(submit());
    expect(await screen.findByText('Email is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
    expect(state().user).toBeNull();
  });
  it('rejects invalid email', async () => {
    const user = userEvent.setup();
    renderWorkflow();
    await user.type(email(), 'invalid');
    await user.type(password(), MOCK_PASSWORD);
    await user.click(submit());
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(state().user).toBeNull();
  });
  it('rejects wrong credentials and clears password', async () => {
    const user = userEvent.setup();
    renderWorkflow();
    await user.type(email(), 'admin@example.com');
    await user.type(password(), 'wrong-password');
    await user.click(submit());
    expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
    await waitFor(() => expect(password()).toHaveValue(''));
    expect(state().user).toBeNull();
  });
  it.each(['admin', 'teacher', 'student'] as const)('logs in as %s and redirects', async (role) => {
    const user = userEvent.setup();
    renderWorkflow();
    await user.click(screen.getByRole('button', { name: role, exact: true }));
    expect(email()).toHaveValue(`${role}@example.com`);
    expect(password()).toHaveValue(MOCK_PASSWORD);
    await user.click(submit());
    expect(await screen.findByRole('heading', { name: `/${role}/dashboard` })).toBeInTheDocument();
    expect(state().status).toBe('authenticated');
    expect(state().user?.role).toBe(role.toUpperCase());
    expect(state().expiresAt).toBeGreaterThan(Date.now());
  });
  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    renderWorkflow();
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password()).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password()).toHaveAttribute('type', 'password');
  });
  it('disables fields and prevents duplicate submission while pending', async () => {
    const original = authApi.login.bind(authApi);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const spy = vi.spyOn(authApi, 'login').mockImplementation(async credentials => {
      await gate;
      return original(credentials);
    });
    try {
      const user = userEvent.setup();
      renderWorkflow();
      await user.click(screen.getByRole('button', { name: 'admin', exact: true }));
      await user.click(submit());
      const pending = await screen.findByRole('button', { name: 'Signing in...' });
      expect(pending).toBeDisabled();
      expect(email()).toBeDisabled();
      expect(password()).toBeDisabled();
      await user.click(pending);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => { release(); });
      spy.mockRestore();
    }
    expect(await screen.findByRole('heading', { name: '/admin/dashboard' })).toBeInTheDocument();
  });
  it('logs out using the account menu and clears private cache', async () => {
    await loginAs('ADMIN');
    queryClient.setQueryData(['private-test'], ['synthetic']);
    const user = userEvent.setup();
    renderWorkflow('/admin/dashboard');
    await user.click(screen.getByRole('button', { name: 'Open account menu' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Logout' }));
    expect(await screen.findByRole('button', { name: 'Sign In' })).toBeInTheDocument();
    expect(state().user).toBeNull();
    await waitFor(() => expect(queryClient.getQueryData(['private-test'])).toBeUndefined());
  });
  it('expires a session on window focus and redirects to login', async () => {
    await loginAs('ADMIN');
    renderWorkflow('/admin/dashboard');
    await act(async () => {
      useAuthStore.setState({ expiresAt: Date.now() - 1 });
      window.dispatchEvent(new Event('focus'));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has expired.');
    expect(state().status).toBe('unauthenticated');
    expect(state().sessionEndReason).toBe('expired');
  });
  it('redirects an unauthenticated visitor to login', async () => {
    renderWorkflow('/admin/dashboard');
    expect(await screen.findByRole('button', { name: 'Sign In' })).toBeInTheDocument();
  });
});
