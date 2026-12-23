import type { MouseEvent, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button, type ButtonProps } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useKeepUntilLoaded } from '@/hooks/common/useKeepUntilLoaded';

/** One fact of the window: a label and its value. `wide` spans both columns where the layout has two. */
export interface DetailFact { label: string; value: ReactNode; wide?: boolean; /** Replaces the value's default classes (a value that needs a different look). */ valueClassName?: string }

/** How the facts are laid out. Each one is the look an existing window already had, so moving a page onto this component changes nothing on screen. */
export type FactsLayout =
  /** Label above value in 3 columns ("-" when empty): Leave. */
  | 'stacked'
  /** Label above value in 4 columns, numbers aligned: an attendance day. */
  | 'stackedFour'
  /** Small label above value in 2 columns: requests. */
  | 'compact'
  /** "Label :" then value, ruled rows in 2 columns ("None" when empty): settings lists. */
  | 'inline'
  /** The same with a fixed label width: disciplinary actions. */
  | 'inlineFixed'
  /** A label column and a value column, ruled rows in 2 columns ("—" when empty): contracts. */
  | 'table';

/** The top of the window: who or what this is. `person` = an avatar with a larger name (requests); `record` = a badge or avatar with a plain name (settings, contracts). */
export interface DetailHeading {
  /** `initials: false` shows the plain silhouette instead of the name's initials. */
  avatar?: { src: string | null; name: string; size?: 'md' | 'lg'; initials?: boolean };
  badge?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Anything to say under the subtitle (for example that the employee is archived). */
  note?: ReactNode;
  look?: 'person' | 'record';
}

/** A footer button. `tone: 'success'` is the green Approve. */
/** `side: 'start'` puts the button at the left of the footer (the forward step, e.g. "Move to Interview"), apart from the buttons at the right. Only used by the `footer` layout. */
export interface DetailAction { label: ReactNode; onClick: () => void; icon?: ReactNode; variant?: ButtonProps['variant']; tone?: 'success'; disabled?: boolean; side?: 'start' }

/** `footer`: the buttons sit in the window's footer as they are; `grid`: a full-width row that is two columns on a phone; `row`: a full-width row; `rowAuto`: a full-width row of buttons that keep their own width. */
export type ActionsLayout = 'footer' | 'grid' | 'row' | 'rowAuto';

/** Two facts a row on a phone: when one is left over at the end (usually the description) it takes the whole row instead of a narrow half. */
const LAST_FILLS_ROW = 'max-sm:[&>:last-child:nth-child(odd)]:col-span-2';

const FACTS: Record<FactsLayout, { list: string; empty?: string }> = {
  stacked: { list: `grid grid-cols-2 gap-4 sm:grid-cols-3 ${LAST_FILLS_ROW}`, empty: '-' },
  stackedFour: { list: `grid grid-cols-2 gap-4 sm:grid-cols-4 ${LAST_FILLS_ROW}` },
  compact: { list: 'mt-4 grid grid-cols-2 gap-x-6 gap-y-3' },
  inline: { list: 'mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2', empty: 'None' },
  inlineFixed: { list: 'mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2' },
  table: { list: 'mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2', empty: '—' },
};
/** The previous record, kept on screen while the next one loads, does nothing when clicked (`inert` says so to the browser, this to the code). */
const ignoreClick = (event: MouseEvent) => { event.preventDefault(); event.stopPropagation(); };
const isEmpty = (value: ReactNode) => value === null || value === undefined || value === '';

export interface RecordDetailDialogProps {
  title: string;
  /** `md` (default), `lg`, or `xl` for a window that holds a whole list (a job's recruitments, a recruitment's stages) without side scrolling. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onClose: () => void;
  /** The rows of the list behind the window, for ‹ ›. */
  nav?: { ids: number[]; current: number; onNavigate: (id: number) => void };
  heading?: DetailHeading;
  /** Shown between the heading and the facts (for example a summary strip and tabs). */
  intro?: ReactNode;
  facts?: DetailFact[];
  layout?: FactsLayout;
  /** Falsy entries are skipped, so `show && { ... }` reads naturally. Leave it out (undefined) for a window with no footer at all; an empty list keeps the footer's space. */
  actions?: (DetailAction | false | null | undefined)[];
  actionsLayout?: ActionsLayout;
  /** After the facts: more sections, a link to comments, a loading line ... */
  children?: ReactNode;
}

/**
 * The details window of a list row, the same for every module: a title with ‹ › to move through the list, a heading (who or what), the facts, any extra
 * content, and the action buttons in the footer. A page passes data; it never writes its own window. Show it only while a row is open (render it conditionally).
 *
 * ‹ › never flicker, whatever the window holds: the record on screen stays, out of reach of clicks, while the next one loads unseen beside it, and gives way once
 * everything in the next one (its own data, a list inside it) has arrived. A page has nothing to do for it.
 */
export function RecordDetailDialog({ title, size, onClose, nav, heading, intro, facts, layout = 'stacked', actions, actionsLayout = 'footer', children }: RecordDetailDialogProps) {
  const { kept, keep } = useKeepUntilLoaded<{ title: string; body: ReactNode; footer: ReactNode }>(nav?.current);
  const shown = (actions ?? []).filter((action): action is DetailAction => !!action);
  const spaced = layout === 'stacked' || layout === 'stackedFour';
  const fill = actionsLayout === 'grid' || actionsLayout === 'row';

  // ‹ › in the title bar: the previous / next row of the list behind the window.
  const position = nav ? nav.ids.indexOf(nav.current) : -1;
  const previousId = nav && position > 0 ? nav.ids[position - 1] : undefined;
  const nextId = nav && position >= 0 ? nav.ids[position + 1] : undefined;
  const stepTo = (target: number | undefined) => {
    if (!nav || target === undefined) return;
    keep(nav.current, { title, body, footer });
    nav.onNavigate(target);
  };
  const step = (target: number | undefined, text: string, icon: ReactNode) => (
    <Button size="iconSm" aria-label={text} disabled={target === undefined} onClick={() => stepTo(target)} className="rounded-full hover:bg-primary-hover disabled:opacity-40">{icon}</Button>
  );

  const buttons = shown.map((action, index) => (
    <Button key={index} variant={action.variant} disabled={action.disabled} onClick={action.onClick}
      className={cn(fill && 'flex-1', action.side === 'start' && actionsLayout === 'footer' && 'mr-auto', action.tone === 'success' && 'bg-success hover:bg-success/90')}>{action.icon}{action.icon ? ' ' : null}{action.label}</Button>
  ));

  const content = (
    <>
      {heading && (!heading.avatar && !heading.badge && !heading.subtitle && !heading.note
        // A name on its own is just a line of text.
        ? <p className="font-semibold text-foreground">{heading.title}</p>
        : (
          <div className="flex items-center gap-3">
            {heading.avatar && <Avatar size={heading.avatar.size ?? 'lg'} src={heading.avatar.src} alt={heading.avatar.name} name={heading.avatar.initials === false ? undefined : heading.avatar.name} />}
            {heading.badge}
            <div className="min-w-0">
              <p className={cn('truncate font-semibold text-foreground', heading.look === 'person' && 'text-base')}>{heading.title}</p>
              {heading.subtitle && <p className={cn('truncate text-xs', heading.look === 'person' ? 'text-text-soft' : 'text-muted-foreground')}>{heading.subtitle}</p>}
              {heading.note}
            </div>
          </div>
        ))}
      {intro}
      {facts && (
        <dl className={FACTS[layout].list}>
          {facts.map((fact) => {
            const value = isEmpty(fact.value) && FACTS[layout].empty ? FACTS[layout].empty : fact.value;
            switch (layout) {
              case 'stacked':
                return <div key={fact.label} className="min-w-0"><dt className="text-xs text-text-soft">{fact.label}</dt><dd className={fact.valueClassName ?? 'mt-0.5 text-sm font-medium break-words'}>{value}</dd></div>;
              case 'stackedFour':
                return <div key={fact.label} className="min-w-0"><dt className="text-xs text-text-soft">{fact.label}</dt><dd className={fact.valueClassName ?? 'text-sm font-medium tabular-nums break-words'}>{value}</dd></div>;
              case 'compact':
                return (
                  <div key={fact.label} className={cn('min-w-0 text-xs', fact.wide && 'col-span-2')}>
                    <dt className="text-muted-foreground">{fact.label}</dt><dd className={fact.valueClassName ?? 'mt-1 font-medium break-words text-foreground'}>{value}</dd>
                  </div>
                );
              case 'inline':
                return (
                  <div key={fact.label} className="flex gap-1.5 border-b border-border py-2 text-xs">
                    <dt className="text-muted-foreground">{fact.label} :</dt><dd className={fact.valueClassName ?? 'font-medium break-words text-foreground'}>{value}</dd>
                  </div>
                );
              case 'inlineFixed':
                return (
                  <div key={fact.label} className="flex gap-1.5 border-b border-border py-2 text-xs">
                    <dt className="w-[84px] shrink-0 text-muted-foreground">{fact.label}</dt>
                    <span aria-hidden className="text-muted-foreground">:</span>
                    <dd className={fact.valueClassName ?? 'min-w-0 font-medium break-words text-foreground'}>{value}</dd>
                  </div>
                );
              case 'table':
                return (
                  <div key={fact.label} className={cn('grid grid-cols-[120px_1fr] gap-2 border-b border-border py-2 text-xs', fact.wide && 'sm:col-span-2')}>
                    <dt className="text-muted-foreground">{fact.label}</dt><dd className={fact.valueClassName ?? 'font-medium break-words text-foreground'}>{value}</dd>
                  </div>
                );
            }
          })}
        </dl>
      )}
      {children}
    </>
  );
  const body = spaced ? <div className="space-y-5">{content}</div> : content;
  const footer = actions ? (actionsLayout === 'footer' ? <>{buttons}</> : <div className={actionsLayout === 'grid' ? 'grid w-full grid-cols-2 gap-2 sm:flex' : 'flex w-full gap-2 max-md:flex-wrap'}>{buttons}</div>) : undefined;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size={size} title={kept ? kept.view.title : title} headerActions={nav && <>{step(previousId, 'Previous', <ChevronLeft className="size-4" />)}{step(nextId, 'Next', <ChevronRight className="size-4" />)}</>}
        footer={kept ? kept.view.footer && <div inert onClickCapture={ignoreClick} className="contents">{kept.view.footer}</div> : footer}>
        {kept && <div key={kept.id} inert onClickCapture={ignoreClick} aria-busy="true" className="contents">{kept.view.body}</div>}
        {/* The next record is laid out while it waits, so its lists already know their size when it is shown. */}
        <div key={nav?.current ?? 'record'} inert={!!kept} aria-hidden={kept ? true : undefined} className={kept ? 'invisible absolute inset-x-0 h-0 overflow-hidden' : 'contents'}>{body}</div>
      </DialogContent>
    </Dialog>
  );
}
