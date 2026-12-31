import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'dark' | 'light';
export interface ThemeApi {
  mode: ThemeMode;
  toggle: () => void;
}

/** Modo oscuro por defecto; la preferencia se guarda en localStorage. */
export function useTheme(): ThemeApi {
  const [mode, setMode] = useState<ThemeMode>(() =>
    typeof localStorage !== 'undefined' && localStorage.getItem('mym-theme') === 'light' ? 'light' : 'dark',
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    localStorage.setItem('mym-theme', mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#0b0f17' : '#f1f5f9');
  }, [mode]);

  const toggle = useCallback(() => setMode((m) => (m === 'dark' ? 'light' : 'dark')), []);
  return { mode, toggle };
}
