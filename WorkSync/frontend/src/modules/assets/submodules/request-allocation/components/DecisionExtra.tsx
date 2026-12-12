import type { ReactNode } from 'react';
import { formatDateTime } from '@/utils/date';

/** One "Label: value" line in a details window. */
export const DetailLine = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="text-sm"><span className="text-text-soft">{label}: </span><span className="text-foreground">{children}</span></div>
);

/** A photo saved with a hand-over or a return, opened in a new tab (the server lets only the people it concerns download it). */
export const PhotoLink = ({ url, label }: { url: string | null; label: string }) => (url
  ? <a className="text-sm text-primary underline" href={url} target="_blank" rel="noreferrer">{label}</a> : null);

/** Under a request's facts: what it was asked for, who decided it and why. */
export function RequestExtra({ description, decidedBy, decidedAt, decisionReason, rejected }: { description?: string; decidedBy: string | null; decidedAt: string | null; decisionReason: string | null; rejected: boolean }) {
  return (
    <div className="mt-3 grid gap-1.5">
      {description && <DetailLine label="Description">{description}</DetailLine>}
      {decidedBy && <DetailLine label={rejected ? 'Rejected by' : 'Decided by'}>{decidedBy}{decidedAt ? ` · ${formatDateTime(decidedAt)}` : ''}</DetailLine>}
      {decisionReason && <DetailLine label="Rejection reason">{decisionReason}</DetailLine>}
    </div>
  );
}

