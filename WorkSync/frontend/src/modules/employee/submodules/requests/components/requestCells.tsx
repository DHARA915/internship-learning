import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
  return <Badge tone={status.tone} outlined={status.outlined} className="whitespace-nowrap" title={status.hint}>{status.label}</Badge>;
}

/** The latest comment; with none, "Add comment" (or "No comments" on a closed request, whose comments are view only);
 * opens the comments drawer without opening the row. */
export function CommentCell({ comment, closed = false, onOpen }: { comment: string | null; closed?: boolean; onOpen: () => void }) {
  return (
    <Button variant="link" className="max-w-full justify-start gap-1.5 overflow-hidden" onClick={(event) => { event.stopPropagation(); onOpen(); }}>
      <MessageSquare className="size-3.5 shrink-0" /><span className="min-w-0 truncate">{comment ?? (closed ? 'No comments' : 'Add comment')}</span>
    </Button>
  );
}
