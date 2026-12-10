import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** The ‹ › pair in a details window's title bar (same look as the Employee requests details): previous / next row of the list behind it. */
export function DetailNav({ ids, current, onNavigate }: { ids: number[]; current: number; onNavigate: (id: number) => void }) {
  const position = ids.indexOf(current);
  const previous = position > 0 ? ids[position - 1] : undefined;
  const next = position >= 0 ? ids[position + 1] : undefined;
  const nav = (target: number | undefined, text: string, icon: React.ReactNode) => (
    <Button size="iconSm" aria-label={text} disabled={target === undefined} onClick={() => target !== undefined && onNavigate(target)} className="rounded-full hover:bg-primary-hover disabled:opacity-40">{icon}</Button>
  );
  return <>{nav(previous, 'Previous', <ChevronLeft className="size-4" />)}{nav(next, 'Next', <ChevronRight className="size-4" />)}</>;
}
