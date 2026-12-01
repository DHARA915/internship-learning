import { useState } from 'react';
import type { Dashboard } from '../types';
import { CATEGORY_CHART, money, percent } from '../chart';

type Part = Dashboard['seatsByCategory'][number];

/**
 * Tickets per seat category as ONE whole split into parts: a tall segmented bar (28px),
 * each part its own block (2px surface gap, 4px corners), its share printed inside when it fits.
 * Used instead of a pie: lengths on one line are easier to compare than angles.
 */
export function CategorySplit({ parts }: { parts: Part[] }) {
  const total = parts.reduce((n, p) => n + p.seats, 0);
  const [active, setActive] = useState<Part['category'] | null>(null);
  const shown = parts.filter((p) => p.seats > 0); // a part at zero draws nothing
  const focus = parts.find((p) => p.category === active);

  if (total === 0) {
    return <p className="flex h-28 items-center justify-center text-sm text-muted-foreground">No tickets sold in this period</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <div className="flex h-7 w-full gap-0.5" role="list" aria-label={`Tickets by seat category, ${total} in total`}>
          {shown.map((p) => {
            const share = (p.seats / total) * 100;
            const c = CATEGORY_CHART[p.category];
            const label = `${c.label}: ${p.seats} ticket${p.seats === 1 ? '' : 's'}, ${percent(share)}, ${money(p.revenue)}`;
            return (
              <div
                key={p.category}
                role="listitem"
                tabIndex={0}
                aria-label={label}
                onPointerEnter={() => setActive(p.category)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(p.category)}
                onBlur={() => setActive(null)}
                className="flex min-w-0 cursor-default items-center rounded px-2 text-xs font-semibold outline-none transition-[filter] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                style={{ flexGrow: p.seats, flexBasis: 0, background: c.color, color: c.textOnFill }}
              >
                {/* only when it fits with padding; otherwise legend + tooltip + table carry it */}
                {share >= 12 && <span className="truncate">{percent(Math.round(share))}</span>}
              </div>
            );
          })}
        </div>
        {focus && (
          <div className="pointer-events-none absolute left-0 top-9 z-10 rounded-lg border border-line bg-card px-3 py-2 text-sm shadow-lg" role="status">
            <p className="font-bold">{focus.seats} ticket{focus.seats === 1 ? '' : 's'} · {percent((focus.seats / total) * 100)}</p>
            <p className="text-xs text-muted-foreground">{CATEGORY_CHART[focus.category].label} · {money(focus.revenue)}</p>
          </div>
        )}
      </div>

      {/* legend: names in block order, with the amounts the blocks don't print */}
      <ul className="flex flex-col divide-y divide-line text-sm">
        {parts.map((p) => (
          <li key={p.category} className="flex items-center gap-2 py-2 first:pt-0">
            <span className="size-3 shrink-0 rounded-sm" style={{ background: CATEGORY_CHART[p.category].color }} aria-hidden />
            <span className="text-foreground">{CATEGORY_CHART[p.category].label}</span>
            <span className="ml-auto whitespace-nowrap text-muted-foreground tabular-nums">
              <span className="font-semibold text-foreground">{p.seats}</span> ticket{p.seats === 1 ? '' : 's'} · {money(p.revenue)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
