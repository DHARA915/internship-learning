import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { api } from './lib/api';
import type { Lookups, MasterRecord, Meta } from './lib/types';

type ToastTone = 'success' | 'error';
interface Toast { id: number; message: string; tone: ToastTone }

interface AppContextValue {
  meta: Meta;
  lookups: Lookups;
  refreshLookups: () => Promise<void>;
  toast: (message: string, tone?: ToastTone) => void;
}

const AppCtx = createContext<AppContextValue | null>(null);

const toastIcon = cva('grid h-[18px] w-[18px] place-items-center rounded-full text-[11px] font-bold', {
  variants: { tone: { success: 'bg-success', error: 'bg-danger' } },
});

export function AppProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta>({ picklists: {}, operators: {} });
  const [lookups, setLookups] = useState<Lookups>({ departments: [], designations: [], locations: [], employees: [] });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const toast = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const refreshLookups = useCallback(async () => {
    try {
      const [departments, designations, locations, employees] = await Promise.all([
        api.get<MasterRecord[]>('/departments'),
        api.get<MasterRecord[]>('/designations'),
        api.get<MasterRecord[]>('/locations'),
        api.get<{ id: number; name: string; employee_id: string }[]>('/employees/options'),
      ]);
      setLookups({
        departments, designations, locations,
        employees: employees.map((e) => ({ id: e.id, name: `${e.name} (${e.employee_id})` })),
      });
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }, [toast]);

  useEffect(() => {
    api.get<Meta>('/meta').then(setMeta).catch((e: Error) => toast(e.message, 'error'));
    void refreshLookups();
  }, [refreshLookups, toast]);

  return (
    <AppCtx.Provider value={{ meta, lookups, refreshLookups, toast }}>
      {children}
      <div className="fixed left-1/2 top-3.5 z-[100] flex -translate-x-1/2 flex-col items-center gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="flex max-w-[90vw] animate-pop items-center gap-2.5 rounded-md bg-toast px-4 py-2.5 text-white shadow-pop">
            <span className={toastIcon({ tone: t.tone })}>{t.tone === 'error' ? '!' : '✓'}</span>
            {t.message}
          </div>
        ))}
      </div>
    </AppCtx.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
