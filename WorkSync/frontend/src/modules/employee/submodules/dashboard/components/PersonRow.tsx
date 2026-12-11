import type { ReactNode } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Badge, type BadgeTone } from '@/components/ui/badge';

/** One row of a dashboard list: avatar, name, a line of detail and a pill on the right. */
export function PersonRow({ name, photo, detail, pill, pillTone = 'danger' }: { name: string; photo: string | null; detail?: string; pill: ReactNode; pillTone?: BadgeTone }) {
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <Avatar size="sm" src={photo} alt={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        {detail && <p className="truncate text-xs text-text-soft">{detail}</p>}
      </div>
      <Badge tone={pillTone} className="shrink-0">{pill}</Badge>
    </li>
  );
}
