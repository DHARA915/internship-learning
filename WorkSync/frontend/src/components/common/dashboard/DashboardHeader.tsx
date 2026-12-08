import type { ReactNode } from 'react';

/** Dashboard page heading: title, today's date and an action (Customize). */
export function DashboardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-text-soft">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
