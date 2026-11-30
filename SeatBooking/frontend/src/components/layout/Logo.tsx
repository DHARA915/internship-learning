import { Armchair } from 'lucide-react';

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className={`flex items-center gap-2 text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-brand'}`}>
      <Armchair className="size-6" aria-hidden />SeatBook
    </span>
  );
}
