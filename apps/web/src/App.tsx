import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { createQueryClient } from './lib/query-client';
import { AppRouter } from './routes/AppRouter';
import { useThemeStore } from './stores/theme.store';

export function App() {
  const [queryClient] = useState(() => createQueryClient());
  const syncSystemTheme = useThemeStore((s) => s.syncSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => syncSystemTheme();
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [syncSystemTheme]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppRouter />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
