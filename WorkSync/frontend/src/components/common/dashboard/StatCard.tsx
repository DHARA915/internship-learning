import type { ComponentType, ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

export type StatTone = 'blue' | 'amber' | 'green' | 'red' | 'purple';

const TONES: Record<StatTone, { icon: string; pill: string }> = {
  blue: { icon: 'bg-blue-50 text-blue-600', pill: 'bg-blue-50 text-blue-700' },
  amber: { icon: 'bg-amber-50 text-amber-600', pill: 'bg-amber-50 text-amber-700' },
  green: { icon: 'bg-green-50 text-green-600', pill: 'bg-green-50 text-green-700' },
  red: { icon: 'bg-red-50 text-red-600', pill: 'bg-red-50 text-red-700' },
  purple: { icon: 'bg-purple-50 text-purple-600', pill: 'bg-purple-50 text-purple-700' },
};

interface Props {
  label: string;
  value: ReactNode;
  /** Small pill under the number ("Pending approval"). */
  hint?: string;
  icon: ComponentType<{ className?: string }>;
  tone?: StatTone;
  /** Makes the whole card a link. */
  to?: string;
}

/** Dashboard number card (Horilla): coloured icon, small caps label, big number, hint pill and a soft corner circle. */
export function StatCard({ label, value, hint, icon: Icon, tone = 'blue', to: until }: Props) {
  const tones = TONES[tone];
  const body = (
    <>
      <span className={cn('grid size-10 place-items-center rounded-xl', tones.icon)}><Icon className="size-5" /></span>
      <p className="mt-4 text-[11px] font-semibold tracking-wider text-text-soft uppercase">{label}</p>
      <p className="mt-1 text-3xl leading-none font-bold text-foreground">{value}</p>
      {hint && <span className={cn('mt-3 inline-block rounded-md px-2 py-0.5 text-[11px] font-medium', tones.pill)}>{hint}</span>}
      <span aria-hidden className="pointer-events-none absolute -right-5 -bottom-5 size-20 rounded-full bg-muted" />
    </>
  );
  const cls = 'relative block overflow-hidden rounded-xl border border-border bg-card p-5 shadow-sm';
  return until ? <Link to={until} className={cn(cls, 'transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary')}>{body}</Link> : <div className={cls}>{body}</div>;
}
