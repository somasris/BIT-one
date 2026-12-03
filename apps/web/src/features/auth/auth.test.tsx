import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../../lib/query-client';
import { useAuthStore } from '../../stores/auth.store';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function renderWithQuery(ui: React.ReactElement) {
  const client = createQueryClient();
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('@bitone/web auth forms', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('validates login form fields with shared Zod schema', async () => {
    const onNavigate = vi.fn();
    renderWithQuery(<LoginPage onNavigate={onNavigate} />);

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
      expect(screen.getByText('Password is required')).toBeInTheDocument();
    });
  });

  it('validates password confirmation on registration form', async () => {
    const onNavigate = vi.fn();
    renderWithQuery(<RegisterPage onNavigate={onNavigate} />);

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Alice' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alice@bitone.dev' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'different123' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    });
  });

  it('submits login and navigates to / on success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            user: {
              id: 'u1',
              email: 'alice@bitone.dev',
              displayName: 'Alice',
              isActive: true,
              emailVerifiedAt: null,
              createdAt: '2026-12-03T00:00:00.000Z',
              updatedAt: '2026-12-03T00:00:00.000Z',
            },
            tokens: { accessToken: 'tok-1', expiresInSeconds: 900 },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const onNavigate = vi.fn();
    renderWithQuery(<LoginPage onNavigate={onNavigate} />);

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alice@bitone.dev' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(onNavigate).toHaveBeenCalledWith('/');
    });
    expect(useAuthStore.getState().user?.email).toBe('alice@bitone.dev');
  });

  it('toggles password visibility on login form', () => {
    const onNavigate = vi.fn();
    renderWithQuery(<LoginPage onNavigate={onNavigate} />);

    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    const toggleButton = screen.getByRole('button', { name: 'Show password' });
    fireEvent.click(toggleButton);
    expect(passwordInput.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(passwordInput.type).toBe('password');
  });
});
