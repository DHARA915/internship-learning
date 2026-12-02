import { useCallback, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'peoplehub.theme';

const current = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

/** Light/dark theme stored per browser. index.html applies it before first paint. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(current);

  useEffect(() => {
    // Follow the OS setting until the user picks a theme explicitly.
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const onChange = (e: MediaQueryListEvent) => {
      let saved: string | null = null;
      try { saved = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
      if (!saved) apply(e.matches ? 'dark' : 'light', false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const apply = useCallback((t: Theme, persist = true) => {
    const root = document.documentElement;
    root.classList.add('theme-switching');
    root.classList.toggle('dark', t === 'dark');
    void root.offsetWidth; // flush styles with transitions disabled
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
    if (persist) { try { localStorage.setItem(KEY, t); } catch { /* storage unavailable */ } }
    setTheme(t);
  }, []);

  const toggle = useCallback(() => apply(current() === 'dark' ? 'light' : 'dark'), [apply]);
  return { theme, toggle, setTheme: apply };
}
