import { useRef, type MouseEvent } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { Avatar } from '@/components/ui/avatar';
import type { OrgNode, OrgSearchPath } from '../types/orgChart.types';
import { Button } from '@/components/ui/button';

const card = cva(
  'relative flex h-[143px] w-[176px] flex-col items-center rounded-[14px] border bg-card px-3.5 pt-[18px] pb-5 text-center transition-[box-shadow,border-color,opacity] duration-200',
  {
    variants: {
      tone: {
        idle: 'border-chart-node-line shadow-[0_1px_2px_rgb(20_20_30/0.04)]',
        active: 'border-primary-line shadow-[0_6px_18px_rgb(20_20_30/0.14)]',
        match: 'border-primary shadow-[0_6px_18px_rgb(20_20_30/0.14)]',
      },
      faded: { true: 'opacity-45', false: '' },
      clickable: { true: 'cursor-pointer select-none', false: '' },
    },
    defaultVariants: { tone: 'idle', faded: false, clickable: false },
  },
);

/** Child connector: half lines to the left/right siblings + a stub down to the card (classic CSS org-chart lines). */
const branch =
  "relative flex flex-col items-center px-3.5 pt-[18px] before:absolute before:top-0 before:left-0 before:w-1/2 before:border-t before:border-chart-link before:content-[''] " +
  "after:absolute after:top-0 after:right-0 after:h-[18px] after:w-1/2 after:border-t after:border-l after:border-chart-link after:content-[''] " +
  'first:before:border-t-0 last:after:border-t-0';

interface Props {
  node: OrgNode;
  depth: number;
  /** Expanded person per level, from the top (one branch open per level, like Horilla). */
  expanded: number[];
  search: OrgSearchPath | null;
  onToggle: (node: OrgNode, depth: number, element: HTMLElement) => void;
}

/** One person + (when open) their direct reports, recursively. */
export function OrgChartNode({ node, depth, expanded, search, onToggle }: Props) {
  const { member, children } = node;
  const open = search ? search.ids[depth] === member.id && search.matchId !== member.id : expanded[depth] === member.id;
  const shown = !open ? [] : search ? children.filter((orgNode) => orgNode.member.id === search.ids[depth + 1]) : children;
  const tone = search?.matchId === member.id ? 'match' : depth === 0 || open ? 'active' : 'idle';
  const count = children.length;
  const canToggle = count > 0 && !search;
  // The whole card opens / closes the team (Horilla), but not when the click ends a drag of the chart.
  const down = useRef<{ x: number; y: number } | null>(null);
  const toggle = (event: MouseEvent<HTMLDivElement>) => {
    const dragState = down.current;
    down.current = null;
    if (!canToggle || (dragState && Math.hypot(event.clientX - dragState.x, event.clientY - dragState.y) > 4)) return;
    onToggle(node, depth, event.currentTarget);
  };

  return (
    <>
      <div data-node-id={member.id} onClick={toggle} onPointerDown={(event) => { down.current = { x: event.clientX, y: event.clientY }; }}
        className={card({ tone, faded: !!search && search.matchId !== member.id, clickable: canToggle })}>
        <Avatar src={member.photo_url} name={member.name} alt={member.name} colorSeed={member.id} size="lg" className="rounded-full ring-3 ring-chart-ring" />
        <p className="mt-2.5 w-full truncate text-sm leading-[21px] font-semibold text-chart-node-name" title={member.name}>{member.name}</p>
        <p className="w-full truncate text-xs leading-[18px] font-medium text-chart-node-meta" title={member.job_position ?? undefined}>{member.job_position ?? '—'}</p>
        {/* Only people with reports get the arrow. No handler of its own: its click (mouse or keyboard) bubbles to the card. */}
        {count > 0 && (
          <Button variant="bare" type="button" disabled={!canToggle} aria-expanded={open}
            aria-label={`${open ? 'Hide' : 'Show'} ${count} direct report${count > 1 ? 's' : ''} of ${member.name}`}
            className="absolute -bottom-[13px] left-1/2 grid size-[26px] -translate-x-1/2 place-items-center rounded-full border border-chart-node-line bg-card text-chart-node-meta shadow-[0_2px_6px_rgb(20_20_30/0.08)] enabled:cursor-pointer enabled:hover:text-primary disabled:cursor-default">
            {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            <span className="absolute -top-[7px] -right-[7px] grid h-[17px] min-w-[17px] place-items-center rounded-full bg-primary px-1 text-[10px] leading-none font-bold text-white">{count}</span>
          </Button>
        )}
      </div>
      {shown.length > 0 && (
        <ul className="relative flex animate-[org-reveal_260ms_ease-out] pt-[36px] before:absolute before:top-[13px] before:left-1/2 before:h-[23px] before:border-l before:border-chart-link before:content-['']">
          {shown.map((orgNode) => (
            <li key={orgNode.member.id} className={branch}>
              <OrgChartNode node={orgNode} depth={depth + 1} expanded={expanded} search={search} onToggle={onToggle} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
