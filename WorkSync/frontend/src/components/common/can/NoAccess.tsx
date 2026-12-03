import { Link } from 'react-router';
import { ShieldOff } from 'lucide-react';
import { paths } from '@/routes/paths';

/** Shown inside the normal layout when a page needs a permission the user doesn't have. */
export function NoAccess() {
  return (
    <section className="grid place-items-center rounded-xl border border-border bg-card px-6 py-16 text-center shadow-card">
      <ShieldOff className="mb-3 size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-lg font-semibold">You don't have access to this page</h1>
      <p className="mt-1 max-w-md text-sm text-text-soft">Your role doesn't include this feature. If you need it, ask HR or your administrator.</p>
      <Link to={paths.root()} className="mt-5 text-sm font-semibold text-primary hover:underline">Go to the home page</Link>
    </section>
  );
}
