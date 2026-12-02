import { LoaderCircle } from 'lucide-react';

/** Full-screen loading indicator (route transitions, session check). */
export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-background text-muted-foreground">
      <span className="flex items-center gap-2 text-sm">
        <LoaderCircle className="size-5 animate-spin text-primary" /> {label}
      </span>
    </div>
  );
}
