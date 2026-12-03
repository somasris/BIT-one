import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { APP_NAME, INITIAL_WORKSPACE_NAME } from '@bitone/types';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-slate-900">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            {INITIAL_WORKSPACE_NAME}
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{APP_NAME}</h1>
          <p className="mt-2 text-sm text-slate-600">
            The People &amp; Work Coordination Platform — Web Foundation Ready.
          </p>
        </div>
      </main>
    </QueryClientProvider>
  );
}
