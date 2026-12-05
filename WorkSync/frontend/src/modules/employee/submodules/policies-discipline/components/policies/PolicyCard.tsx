import { Eye, EyeOff, Paperclip, SquarePen, Trash2, TriangleAlert, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RowActionButton } from '@/components/common/DataTable';
import { richTextExcerpt } from '@/components/common/rich-text';
import type { PolicyListItem } from '../../types/policy.types';
import { ContentCard } from '../ContentCard';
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
    <ContentCard title={p.title}
      actions={(onEdit || onDelete) && <>
        {onEdit && <RowActionButton label={`Edit ${p.title}`} onClick={onEdit}><SquarePen /></RowActionButton>}
        {onDelete && <RowActionButton tone="danger" label={`Delete ${p.title}`} onClick={onDelete}><Trash2 /></RowActionButton>}
      </>}
      meta={manage && <>
        {!p.is_published && <Badge>Draft</Badge>}
        {audience
          ? <Badge tone="neutral"><Users className="size-3" />{audience}</Badge>
          : <Badge tone="danger" title="Nobody can see this policy. Edit it and choose who sees it."><TriangleAlert className="size-3" />No audience</Badge>}
        {!!p.attachment_count && <Badge tone="neutral"><Paperclip className="size-3" />{p.attachment_count}</Badge>}
      </>}
      footer={<>
        <Button variant="light" className="flex-1" onClick={onView}>View Policy</Button>
        {onTogglePublish && (
          <Button variant={p.is_published ? 'secondary' : 'primary'} disabled={publishing} onClick={onTogglePublish}>
            {p.is_published ? <><EyeOff className="size-3.5" /> Unpublish</> : <><Eye className="size-3.5" /> Publish</>}
          </Button>
        )}
      </>}>
      <p className="line-clamp-3">{richTextExcerpt(p.body, 200) || 'None'}</p>
    </ContentCard>
  );
}
