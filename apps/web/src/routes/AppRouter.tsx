import { useEffect, useState } from 'react';
import { APP_NAME, INITIAL_WORKSPACE_NAME } from '@bitone/types';

function FoundationHomeView() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
          {INITIAL_WORKSPACE_NAME}
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">{APP_NAME}</h1>
        <p className="mt-2 text-sm text-slate-600">
          The People &amp; Work Coordination Platform — Platform Foundation Ready.
        </p>
      </div>
    </main>
  );
}

function NotFoundView({ onNavigateHome }: { onNavigateHome: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold">Page Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">The requested route does not exist.</p>
        <button
          type="button"
          onClick={onNavigateHome}
          className="mt-4 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
        >
          Return Home
        </button>
      </div>
    </main>
  );
}

export function AppRouter() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateHome = () => {
    window.history.pushState({}, '', '/');
    setPathname('/');
  };

  if (pathname === '/' || pathname === '') {
    return <FoundationHomeView />;
  }

  return <NotFoundView onNavigateHome={navigateHome} />;
}
