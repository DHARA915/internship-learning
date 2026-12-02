import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { QueryProvider } from './QueryProvider';
import { StoreProvider } from './StoreProvider';

/** Every app-wide provider, composed once. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <QueryProvider>
        {children}
        {/* Horilla-style alerts: tinted background, coloured left bar, under the header on the right */}
        <Toaster position="top-right" offset={{ top: 80, right: 0 }} toastOptions={{
          unstyled: true,
          classNames: {
            toast: 'flex w-[420px] max-w-[calc(100vw-24px)] items-center gap-3 border-l-4 px-4 py-3.5 text-base text-foreground shadow-card',
            success: 'border-l-success bg-success-soft',
            error: 'border-l-destructive bg-danger-soft',
          },
        }} />
      </QueryProvider>
    </StoreProvider>
  );
}
