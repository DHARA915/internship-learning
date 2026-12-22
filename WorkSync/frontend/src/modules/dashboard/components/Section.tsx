import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

/** One area of the dashboard: its name, a link to the module's own Dashboard, and one or more rows of panels. */
export function Section({ title, to: linkTo, children }: { title: string; to?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {linkTo && <Link to={linkTo} aria-label={`Open the ${title} dashboard`} className="text-xs font-semibold text-primary hover:underline">Open dashboard</Link>}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

/** Panels side by side: they always fill the row, however many the viewer gets, and wrap when there is no room. */
export const PanelRow = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap gap-4">{children}</div>;

/** A panel's place in the row: `wide` takes about two thirds next to a normal one. It stretches to the height of its neighbours. */
export function Panel({ wide, children }: { wide?: boolean; children: ReactNode }) {
  return <div className={cn('grid min-w-0', wide ? 'grow-[2] basis-[460px]' : 'grow basis-[290px]')}>{children}</div>;
}
