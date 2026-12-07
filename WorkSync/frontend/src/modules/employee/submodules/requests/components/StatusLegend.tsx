import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

interface Props<Status extends string> {
  order: readonly Status[];
  styles: Record<Status, { label: string; dot: string }>;
  active: string | undefined;
  onToggle: (status: Status) => void;
}

/** Horilla status legend: a coloured dot per status; clicking one filters the list by it (again to clear). */
export function StatusLegend<Status extends string>({ order, styles, active, onToggle }: Props<Status>) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
      {order.map((st) => (
        <Button key={st} variant="outline" size="sm" aria-pressed={active === st} onClick={() => onToggle(st)}
          className={cn('h-[34px] px-4', active === st && 'border-primary text-primary')}>
          <span className={cn('size-3 rounded-full', styles[st].dot)} /> {styles[st].label}
        </Button>
      ))}
    </div>
  );
}
