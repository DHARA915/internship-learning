import { LoaderCircle } from 'lucide-react';

/** Full-screen loading indicator (route transitions, session check). */
export function PageLoader({ label = 'Loading…', inline = false }: { label?: string; inline?: boolean }) {
  return (
    <div role="status" className={inline ? 'grid place-items-center py-20 text-muted-foreground' : 'grid min-h-dvh place-items-center bg-background text-muted-foreground'}>
      <span className="flex items-center gap-2 text-sm">
        <LoaderCircle className="size-5 animate-spin text-primary" /> {label}
      </span>
    </div>
  );
}
