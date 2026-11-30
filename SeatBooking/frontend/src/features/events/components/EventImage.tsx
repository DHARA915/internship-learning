import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Event picture, or a brand-coloured tile when there is none / it fails to load. */
export function EventImage({ url, title, className }: { url: string | null; title: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (url && !failed) {
    return <img src={url} alt={title} onError={() => setFailed(true)} className={cn('object-cover', className)} />;
  }
  return (
    <div className={cn('flex items-center justify-center bg-gradient-to-br from-brand to-brand/70 text-white', className)} aria-hidden="true">
      <CalendarDays className="size-1/3 max-h-10 max-w-10 opacity-80" />
    </div>
  );
}
