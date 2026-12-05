import type { ReactNode } from 'react';

interface Props {
  title: string;
  /** Search, Filter, Create… on the right of the grey bar. */
  actions?: ReactNode;
  /** Above the title (e.g. Back). */
  top?: ReactNode;
  description?: string;
  children: ReactNode;
}

/** A Policies & Discipline tab panel: Horilla's grey title bar with its actions, a short description, then the content. */
export function TabPanel({ title, actions, top, description, children }: Props) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-md border border-border">
      {top && <div className="flex justify-end px-3 pt-3 sm:px-4">{top}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-2.5 sm:px-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="p-2 sm:px-2.5">
        {description && <p className="mx-1 mt-1 mb-3 text-xs text-text-soft">{description}</p>}
        {children}
      </div>
    </section>
  );
}
