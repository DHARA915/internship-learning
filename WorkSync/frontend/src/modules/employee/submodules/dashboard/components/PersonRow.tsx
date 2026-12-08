import type { ReactNode } from 'react';
import { Avatar } from '@/components/ui/avatar';

/** One row of a dashboard list: avatar, name, a line of detail and a pill on the right. */
export function PersonRow({ name, photo, detail, pill, pillTone = 'red' }: { name: string; photo: string | null; detail?: string; pill: ReactNode; pillTone?: 'red' | 'amber' | 'green' }) {
  const tone = { red: 'bg-red-50 text-red-600', amber: 'bg-amber-50 text-amber-700', green: 'bg-green-50 text-green-700' }[pillTone];
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <Avatar size="sm" src={photo} alt={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        {detail && <p className="truncate text-xs text-text-soft">{detail}</p>}
      </div>
      <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${tone}`}>{pill}</span>
    </li>
  );
}
