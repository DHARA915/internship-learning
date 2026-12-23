import type { ReactNode } from 'react';
import { TOOLBAR_ROW } from '@/components/common/toolbarRow';

interface Props {
  title: string;
  /** Search, Filter, Create… on the right of the title. */
  actions?: ReactNode;
  /** Above the title (e.g. Back). */
  top?: ReactNode;
  children: ReactNode;
}

/** A Policies & Discipline tab panel (Horilla): a plain title row with its actions, then the content. */
export function TabPanel({ title, actions, top, children }: Props) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-md border border-border">
      {top && <div className="flex justify-end px-3 pt-3 sm:px-4">{top}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 pt-3 pb-2 sm:px-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {actions && <div className={TOOLBAR_ROW}>{actions}</div>}
      </div>
      <div className="p-2 sm:px-2.5">{children}</div>
    </section>
  );
}
