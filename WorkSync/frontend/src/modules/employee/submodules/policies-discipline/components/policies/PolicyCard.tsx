import { Eye, EyeOff, Paperclip, SquarePen, Trash2, TriangleAlert, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RowActionButton } from '@/components/common/DataTable';
import { richTextExcerpt } from '@/components/common/rich-text';
import type { PolicyListItem } from '../../types/policy.types';
import { audienceLabel } from './audienceLabel';

interface Props {
  policy: PolicyListItem;
  /** HR view: draft badge, audience and file count. */
  manage: boolean;
  onView: () => void;
  /** Omitted when the user may not do it. */
  onEdit?: () => void;
  onDelete?: () => void;
  onTogglePublish?: () => void;
  publishing?: boolean;
}

/** Horilla policy card: title with edit / delete, a short preview of the text, and View Policy. */
export function PolicyCard({ policy: p, manage, onView, onEdit, onDelete, onTogglePublish, publishing }: Props) {
  const audience = manage ? audienceLabel(p) : null;
  return (
    <article aria-label={p.title} className="flex flex-col rounded-lg border border-border bg-card p-4 shadow-card">
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 text-[16px] leading-snug font-semibold break-words">{p.title}</h3>
        {(onEdit || onDelete) && (
          <div className="flex shrink-0 gap-1">
            {onEdit && <RowActionButton label={`Edit ${p.title}`} onClick={onEdit}><SquarePen /></RowActionButton>}
            {onDelete && <RowActionButton tone="danger" label={`Delete ${p.title}`} onClick={onDelete}><Trash2 /></RowActionButton>}
          </div>
        )}
      </div>

      {manage && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {!p.is_published && <Badge>Draft</Badge>}
          {audience
            ? <Badge tone="neutral"><Users className="size-3" />{audience}</Badge>
            : <Badge tone="danger" title="Nobody can see this policy. Edit it and choose who sees it."><TriangleAlert className="size-3" />No audience</Badge>}
          {!!p.attachment_count && <Badge tone="neutral"><Paperclip className="size-3" />{p.attachment_count}</Badge>}
        </div>
      )}

      <div className="mt-3 min-h-[6.5rem] flex-1 rounded-md border border-border px-3 py-2 text-sm text-text-soft">
        <p className="line-clamp-4">{richTextExcerpt(p.body, 240) || 'No description'}</p>
      </div>

      <div className="mt-3 flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onView}>View Policy</Button>
        {onTogglePublish && (
          <Button variant={p.is_published ? 'secondary' : 'primary'} disabled={publishing} onClick={onTogglePublish}>
            {p.is_published ? <><EyeOff className="size-3.5" /> Unpublish</> : <><Eye className="size-3.5" /> Publish</>}
          </Button>
        )}
      </div>
    </article>
  );
}
