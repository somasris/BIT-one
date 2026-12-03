import type { ReactNode } from 'react';
import { APP_NAME, INITIAL_WORKSPACE_NAME } from '@bitone/types';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 text-slate-900">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
          {INITIAL_WORKSPACE_NAME}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{APP_NAME}</h1>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
