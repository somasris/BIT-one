import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { useAuthStore } from './stores/auth.store';

describe('@bitone/web App authentication routing', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
    window.history.pushState({}, '', '/');
  });

  it('redirects unauthenticated visitors from / to /login and renders BITone', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ code: 'UNAUTHORIZED', message: 'Authentication required' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'BITone' })).toBeInTheDocument();
    expect(screen.getByText('PS Core')).toBeInTheDocument();
  });
});
