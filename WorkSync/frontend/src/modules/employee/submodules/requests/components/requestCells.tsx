import { MessageSquare } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { StatusBadgeInfo } from './requestColumns';

/** Avatar and name; an archived employee is struck through. */
export function PersonCell({ person }: { person: { name: string; photo_url: string | null; is_active: boolean } | null }) {
  if (!person) return null;
  return (
    <span className="flex items-center gap-2"><Avatar size="xs" src={person.photo_url} alt={person.name} /><span className={cn('truncate', !person.is_active && 'line-through opacity-60')} title={person.is_active ? undefined : 'Archived'}>{person.name}</span></span>
  );
}

/** The status as the shared Badge. */
export function StatusCell({ status }: { status: StatusBadgeInfo }) {
  return <Badge tone={status.tone} className={cn('whitespace-nowrap', status.className)} title={status.hint}>{status.label}</Badge>;
}

/** The latest comment; with none, "Add comment" (or "No comments" on a closed request, whose comments are view only);
 * opens the comments drawer without opening the row. */
export function CommentCell({ comment, closed = false, onOpen }: { comment: string | null; closed?: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="flex max-w-full items-center gap-1.5 text-primary hover:underline" onClick={(e) => { e.stopPropagation(); onOpen(); }}>
      <MessageSquare className="size-3.5 shrink-0" /><span className="truncate">{comment ?? (closed ? 'No comments' : 'Add comment')}</span>
    </button>
  );
}
