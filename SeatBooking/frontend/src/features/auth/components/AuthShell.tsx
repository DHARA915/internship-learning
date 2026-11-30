import type { ReactNode } from 'react';
import { Armchair, Clock, Radio, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';

const POINTS = [
  { icon: Radio, text: 'Live seat status for every event' },
  { icon: Clock, text: 'Seats held for 5 minutes while you pay' },
  { icon: ShieldCheck, text: 'No double bookings, ever' },
];

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Small line under the card, e.g. "No account? Create one" */
  footer?: ReactNode;
}

/** Brand panel on the left (desktop) + a card for the form. Shared by login and register. */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="min-h-screen desktop:grid desktop:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-brand p-12 text-white desktop:flex desktop:flex-col desktop:justify-between">
        {/* soft decoration, purely visual */}
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full bg-white/5 blur-2xl" aria-hidden />

        <Logo light />
        <div className="relative space-y-6">
          <Armchair className="size-12 opacity-80" aria-hidden />
          <h1 className="max-w-md text-4xl font-extrabold leading-tight tracking-tight">Book the best seat in the house.</h1>
          <ul className="space-y-3 text-white/90">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-lg bg-white/15"><Icon className="size-4" /></span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/70">&copy; SeatBook</p>
      </section>

      <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10 tablet:px-8 desktop:min-h-0">
        <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-sm tablet:p-8">
          <div className="mb-6 desktop:hidden"><Logo /></div>
          <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">{subtitle}</p>
          {children}
        </div>
        {footer && <p className="text-sm text-muted-foreground">{footer}</p>}
      </main>
    </div>
  );
}
