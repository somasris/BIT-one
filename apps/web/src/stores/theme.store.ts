import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'bitone.theme';

function readStoredTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'system';
}

function resolveDarkMode(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function applyThemeToDocument(mode: ThemeMode): 'light' | 'dark' {
  const isDark = resolveDarkMode(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark);
  }
  return isDark ? 'dark' : 'light';
}

interface ThemeState {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  syncSystemTheme: () => void;
}

const initialMode = typeof window !== 'undefined' ? readStoredTheme() : 'light';
const initialResolved = applyThemeToDocument(initialMode);

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: initialMode,
  resolved: initialResolved,
  setTheme: (mode) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
    const resolved = applyThemeToDocument(mode);
    set({ mode, resolved });
  },
  toggleTheme: () => {
    const next: ThemeMode = get().resolved === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },
  syncSystemTheme: () => {
    const mode = get().mode;
    if (mode === 'system') {
      set({ resolved: applyThemeToDocument('system') });
    }
  },
}));
