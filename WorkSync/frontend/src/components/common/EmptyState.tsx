import type { ReactNode } from 'react';
import { Users } from 'lucide-react';

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-16 text-center">
      <Users className="size-10 text-muted-foreground" />
      <p className="text-base text-text-soft">{title}</p>
      {children}
    </div>
  );
}
