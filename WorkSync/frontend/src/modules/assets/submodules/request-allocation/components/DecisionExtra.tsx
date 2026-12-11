import type { ReactNode } from 'react';
import { formatDateTime } from '@/utils/date';

const Line = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="text-sm"><span className="text-text-soft">{label}: </span><span className="text-foreground">{children}</span></div>
);

/** A photo saved with a hand-over or a return, opened in a new tab (the server lets only the people it concerns download it). */
export const PhotoLink = ({ url, label }: { url: string | null; label: string }) => (url
  ? <a className="text-sm text-primary underline" href={url} target="_blank" rel="noreferrer">{label}</a> : null);

/** Under a request's facts: the reason it was asked for, who decided it and why. */
export function RequestExtra({ reason, decidedBy, decidedAt, decisionReason, rejected }: { reason?: string; decidedBy: string | null; decidedAt: string | null; decisionReason: string | null; rejected: boolean }) {
  return (
    <div className="mt-3 grid gap-1.5">
      {reason && <Line label="Reason">{reason}</Line>}
      {decidedBy && <Line label={rejected ? 'Rejected by' : 'Decided by'}>{decidedBy}{decidedAt ? ` · ${formatDateTime(decidedAt)}` : ''}</Line>}
      {decisionReason && <Line label="Rejection reason">{decisionReason}</Line>}
    </div>
  );
}

export { Line as DetailLine };
