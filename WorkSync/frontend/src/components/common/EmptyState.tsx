import type { ComponentType, ReactNode } from 'react';
import { Users } from 'lucide-react';

export function EmptyState({ title, children, icon: Icon = Users }: { title: string; children?: ReactNode; icon?: ComponentType<{ className?: string }> }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-16 text-center">
      <Icon className="size-10 text-muted-foreground" />
      <p className="text-base text-text-soft">{title}</p>
      {children}
    </div>
  );
}
