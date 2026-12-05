import type { ReactNode } from 'react';

interface Props {
  title: string;
  /** Top right: edit / delete buttons or a ⋮ menu. */
  actions?: ReactNode;
  /** Under the title (e.g. Draft / audience badges). */
  meta?: ReactNode;
  children: ReactNode;
  /** Bottom buttons (View Policy, View FAQs…). */
  footer: ReactNode;
}

/** The card both tabs use (Policies and FAQ categories): title with actions, content, and buttons at the bottom. */
export function ContentCard({ title, actions, meta, children, footer }: Props) {
  return (
    <article aria-label={title} className="flex flex-col rounded-md border border-border bg-card p-4 shadow-card">
      <div className="flex min-h-7 items-start gap-2">
        <h3 className="min-w-0 flex-1 text-[15px] leading-snug font-semibold break-words">{title}</h3>
        {actions && <div className="flex shrink-0 gap-1">{actions}</div>}
      </div>
      {meta && <div className="mt-2 flex flex-wrap gap-1.5">{meta}</div>}
      <div className="mt-2.5 mb-3 flex-1 text-sm text-text-soft">{children}</div>
      <div className="flex flex-wrap gap-2 [&>*]:min-w-[120px] [&>*]:flex-1">{footer}</div>
    </article>
  );
}

/** Card grid of the tabs: rows keep their own height, so one card never stretches to fill the panel. */
export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid content-start gap-3 p-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</div>;
}
