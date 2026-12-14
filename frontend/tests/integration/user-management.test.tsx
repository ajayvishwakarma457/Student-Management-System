import '../utils/integration-setup';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import UserListPage from '../../src/features/users/pages/UserListPage';
import CreateUserPage from '../../src/features/users/pages/CreateUserPage';
import EditUserPage from '../../src/features/users/pages/EditUserPage';
import { userService } from '../../src/features/users/services/user.service';
import { usersMock } from '../../src/features/users/mocks/users.mock';
import type { User } from '../../src/features/users/types/user.types';

// Override both flags at module evaluation, not after imports.
vi.mock('../../src/config/env', async (importOriginal) => {
    const original = await importOriginal<typeof import('../../src/config/env')>();
    return { ...original, env: { ...original.env, IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: true, ENABLE_DEBUG: false, API_BASE_URL: 'https://api.example.test/api/v1' } };
});

const filters = { page: 1, limit: 100 };
const input = { name: 'Integration User', email: 'integration@example.test', role: 'STUDENT' as const };
let seed: User[];

beforeEach(async () => {
    await loginAs('ADMIN');
    seed = (await userService.getUsers(filters)).items;
});

afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    await loginAs('ADMIN');
    const current = (await userService.getUsers(filters)).items;
    for (const row of current) {
        if (!seed.some(item => item.id === row.id)) await userService.deleteUser(row.id);
    }
    for (const row of seed) {
        if (row.id === 'mock-admin') continue;
        const existing = current.find(item => item.id === row.id);
        if (!existing) throw new Error('A seed user was deleted; tests must delete only temporary users.');
        if (existing.name !== row.name || existing.email !== row.email || existing.role !== row.role) {
            await userService.updateUser(row.id, { name: row.name, email: row.email, role: row.role });
        }
        if (existing.isActive !== row.isActive) await userService.updateUserStatus(row.id, row.isActive);
    }
    await import('../../src/stores/auth.store').then(({ useAuthStore }) => useAuthStore.getState().reset());
});

function open(route = '/admin/users') {
    return renderWithProviders(<Routes>
        <Route path="/admin/users" element={<UserListPage />} />
        <Route path="/admin/users/create" element={<CreateUserPage />} />
        <Route path="/admin/users/:id/edit" element={<EditUserPage />} />
    </Routes>, { route });
}
const button = (name: string) => screen.getByRole('button', { name });
async function fill(user: ReturnType<typeof userEvent.setup>, email = input.email) {
    await user.type(screen.getByLabelText('Full Name'), input.name);
    await user.type(screen.getByLabelText('Email Address'), email);
}

describe('User management integration', () => {
    it('renders the list and seed users', async () => {
        open();
        expect(await screen.findByText('User Management')).toBeInTheDocument();
        for (const row of usersMock) expect(await screen.findByText(row.email)).toBeInTheDocument();
    });
    it('creates a user through the real form and refreshes the list', async () => {
        const user = userEvent.setup(); open();
        await screen.findByText('rahul@example.com');
        await user.click(button('Add User')); await fill(user);
        await user.click(button('Create User'));
        expect(await screen.findByText(input.email)).toBeInTheDocument();
        expect((await userService.getUsers(filters)).items).toEqual(expect.arrayContaining([expect.objectContaining(input)]));
    });
    it('blocks invalid form submission', async () => {
        const user = userEvent.setup(); open('/admin/users/create');
        await user.click(button('Create User'));
        await waitFor(() => expect(screen.getByLabelText('Full Name')).toHaveAttribute('aria-invalid', 'true'));
        expect((await userService.getUsers(filters)).pagination.total).toBe(seed.length);
    });
    it('displays duplicate email error', async () => {
        const user = userEvent.setup(); open('/admin/users/create');
        await fill(user, 'rahul@example.com'); await user.click(button('Create User'));
        expect(await screen.findByText('Email already exists.')).toBeInTheDocument();
    });
    it('edits a user and changes role', async () => {
        const row = await userService.createUser(input);
        const user = userEvent.setup(); open(`/admin/users/${row.id}/edit`);
        const name = await screen.findByLabelText('Full Name');
        await user.clear(name); await user.type(name, 'Updated User');
        await user.selectOptions(screen.getByLabelText('Role'), 'TEACHER');
        await user.click(button('Update User'));
        expect(await screen.findByText('Updated User')).toBeInTheDocument();
        expect(await userService.getUserById(row.id)).toMatchObject({ name: 'Updated User', role: 'TEACHER' });
    });
    it.each([true, false])('changes active status from %s', async (active) => {
        const row = await userService.createUser(input);
        if (!active) await userService.updateUserStatus(row.id, false);
        const user = userEvent.setup(); open();
        await user.click(await screen.findByRole('button', { name: `${active ? 'Deactivate' : 'Activate'} ${input.name}` }));
        await user.click(button('Confirm'));
        expect(await screen.findByRole('button', { name: `${active ? 'Activate' : 'Deactivate'} ${input.name}` })).toBeInTheDocument();
        expect((await userService.getUserById(row.id)).isActive).toBe(!active);
    });
    it.each([true, false])('handles deletion confirmation=%s', async (confirm) => {
        const row = await userService.createUser(input);
        const user = userEvent.setup(); open();
        await user.click(await screen.findByRole('button', { name: `Delete ${input.name}` }));
        await user.click(button(confirm ? 'Confirm' : 'Cancel'));
        if (confirm) {
            await waitFor(() => expect(screen.queryByText(input.email)).not.toBeInTheDocument());
            await expect(userService.getUserById(row.id)).rejects.toMatchObject({ statusCode: 404 });
        } else expect(await userService.getUserById(row.id)).toMatchObject(input);
    });
    it('searches by email', async () => {
        const user = userEvent.setup(); open(); await screen.findByText('rahul@example.com');
        // await user.type(screen.getByLabelText('Search users'), 'rahul@example.com');
        // await waitFor(() => expect(screen.queryByText('priya@example.com')).not.toBeInTheDocument());
        // expect(screen.getByText('rahul@example.com')).toBeInTheDocument();
        await user.type(screen.getByLabelText('Search users'), 'rahul@example.com');
        await waitFor(() => {
            expect(screen.getByText('rahul@example.com')).toBeInTheDocument();
            expect(screen.queryByText('priya@example.com')).not.toBeInTheDocument();
        }, {
            timeout: 3000,
        });
    });
    it('filters by role', async () => {
        const user = userEvent.setup(); open(); await screen.findByText('rahul@example.com');
        await user.selectOptions(screen.getByLabelText('Filter by role'), 'TEACHER');
        await waitFor(() => expect(screen.queryByText('priya@example.com')).not.toBeInTheDocument());
        expect(screen.getByText('rahul@example.com')).toBeInTheDocument();
    });
    it('filters by status', async () => {
        const user = userEvent.setup(); open(); await screen.findByText('rahul@example.com');
        await user.selectOptions(screen.getByLabelText('Filter by status'), 'INACTIVE');
        await waitFor(() => expect(screen.queryByText('rahul@example.com')).not.toBeInTheDocument());
        expect(screen.getByText('amit@example.com')).toBeInTheDocument();
    });
    it('paginates service results', async () => {
        const first = await userService.getUsers({ page: 1, limit: 2 });
        const second = await userService.getUsers({ page: 2, limit: 2 });
        expect(first.items).toHaveLength(2); expect(second.items).toHaveLength(2);
        expect(first.pagination.total).toBe(seed.length);
        expect(first.items.map(row => row.id)).not.toEqual(second.items.map(row => row.id));
    });
    it('displays list service errors', async () => {
        vi.spyOn(userService, 'getUsers').mockRejectedValueOnce(new Error('Test failure'));
        open(); expect(await screen.findByText('Unable to load users')).toBeInTheDocument();
    });
    it.each(['TEACHER', 'STUDENT'] as const)('denies %s service access', async role => {
        await loginAs(role);
        await expect(userService.getUsers(filters)).rejects.toMatchObject({ statusCode: 403 });
    });
    it('protects administrator controls and service mutations', async () => {
        open(); await screen.findByText('admin@example.com');
        expect(button('Delete Demo Administrator')).toBeDisabled();
        expect(button('Edit Demo Administrator')).toBeDisabled();
        await expect(userService.deleteUser('mock-admin')).rejects.toMatchObject({ statusCode: 403 });
        await expect(userService.updateUserStatus('mock-admin', false)).rejects.toMatchObject({ statusCode: 403 });
    });
});
