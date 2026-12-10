import type { ComponentType, ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';
import { Badge, type BadgeTone } from '@/components/ui/badge';

export type StatTone = 'blue' | 'amber' | 'green' | 'red' | 'purple';

/** The icon's colours, and the `Badge` tone of the hint under the number. */
const TONES: Record<StatTone, { icon: string; badge: BadgeTone }> = {
  blue: { icon: 'bg-blue-50 text-blue-600', badge: 'info' },
  amber: { icon: 'bg-amber-50 text-amber-600', badge: 'warning' },
  green: { icon: 'bg-green-50 text-green-600', badge: 'success' },
  red: { icon: 'bg-red-50 text-red-600', badge: 'danger' },
  purple: { icon: 'bg-purple-50 text-purple-600', badge: 'purple' },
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
      {hint && <Badge tone={tones.badge} size="xs" className="mt-3">{hint}</Badge>}
      <span aria-hidden className="pointer-events-none absolute -right-5 -bottom-5 size-20 rounded-full bg-muted" />
    </>
  );
  const cls = 'relative block overflow-hidden rounded-xl border border-border bg-card p-5 shadow-sm';
  return until ? <Link to={until} className={cn(cls, 'transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary')}>{body}</Link> : <div className={cls}>{body}</div>;
}
