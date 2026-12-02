import { useCallback, useState } from 'react';
import { STORAGE_KEYS } from '@/constants/storageKeys';

export type Theme = 'light' | 'dark';

/** Light/dark theme. Light is the default; the user's choice is saved per browser. */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));

  const setTheme = useCallback((t: Theme) => {
    const root = document.documentElement;
    root.classList.add('theme-switching');
    root.classList.toggle('dark', t === 'dark');
    void root.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
    try { localStorage.setItem(STORAGE_KEYS.theme, t); } catch { /* storage unavailable */ }
    setThemeState(t);
  }, []);

  return { theme, setTheme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}
