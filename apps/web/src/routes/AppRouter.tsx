import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { LoadingState } from '../components/ui/FeedbackStates';
import { useAuthHydration } from '../features/auth/hooks';
import { AccountPage } from '../features/auth/pages/AccountPage';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { HomePage } from '../features/auth/pages/HomePage';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { RegisterPage } from '../features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { AssignmentsPage } from '../features/rbac/pages/AssignmentsPage';
import { PermissionsPage } from '../features/rbac/pages/PermissionsPage';
import { RoleDetailPage } from '../features/rbac/pages/RoleDetailPage';
import { RolesPage } from '../features/rbac/pages/RolesPage';
import { useAuthStore } from '../stores/auth.store';

function ProtectedRoute({
  onNavigate,
  children,
}: {
  onNavigate: (path: string) => void;
  children: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useEffect(() => {
    if (isHydrated && !user) {
      onNavigate('/login');
    }
  }, [isHydrated, onNavigate, user]);

  if (!isHydrated || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Checking session..." />
      </main>
    );
  }

  return <>{children}</>;
}

function PublicOnlyRoute({
  onNavigate,
  children,
}: {
  onNavigate: (path: string) => void;
  children: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useEffect(() => {
    if (isHydrated && user) {
      onNavigate('/');
    }
  }, [isHydrated, onNavigate, user]);

  if (!isHydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Loading..." />
      </main>
    );
  }

  if (user) {
    return null;
  }

  return <>{children}</>;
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
  useAuthHydration();

  const [pathname, setPathname] = useState(() => window.location.pathname || '/');

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const targetPath = path || '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setPathname(targetPath.split('?')[0] || '/');
  }, []);

  if (pathname === '/login') {
    return (
      <PublicOnlyRoute onNavigate={navigate}>
        <LoginPage onNavigate={navigate} />
      </PublicOnlyRoute>
    );
  }

  if (pathname === '/register') {
    return (
      <PublicOnlyRoute onNavigate={navigate}>
        <RegisterPage onNavigate={navigate} />
      </PublicOnlyRoute>
    );
  }

  if (pathname === '/forgot-password') {
    return (
      <PublicOnlyRoute onNavigate={navigate}>
        <ForgotPasswordPage onNavigate={navigate} />
      </PublicOnlyRoute>
    );
  }

  if (pathname === '/reset-password') {
    return (
      <PublicOnlyRoute onNavigate={navigate}>
        <ResetPasswordPage onNavigate={navigate} />
      </PublicOnlyRoute>
    );
  }

  if (pathname === '/' || pathname === '') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <HomePage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/account') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <AccountPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/roles') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <RolesPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/permissions') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <PermissionsPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname.startsWith('/roles/')) {
    const roleId = pathname.slice('/roles/'.length).trim();
    if (roleId) {
      return (
        <ProtectedRoute onNavigate={navigate}>
          <RoleDetailPage roleId={roleId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }
  }

  if (pathname === '/access/assignments') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <AssignmentsPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  return <NotFoundView onNavigateHome={() => navigate('/')} />;
}
