import { FileText } from 'lucide-react';
import type { LeaveRequestFacts } from '../types/leaveRequest.types';

/** In a request's details: why it was decided that way, what the employee wrote, and the attached file. */
export function RequestExtra({ row }: { row: LeaveRequestFacts }) {
  return (
    <>
      {row.decision_reason && <section aria-label="Decision"><h3 className="mb-1 text-sm font-semibold">{row.status === 'rejected' ? 'Reason for rejection' : 'Decision'}</h3><p className="text-sm text-text-soft">{row.decision_reason}</p></section>}
      <section aria-label="Description"><h3 className="mb-1 text-sm font-semibold">Description</h3><p className="text-sm whitespace-pre-line text-text-soft">{row.description}</p></section>
      {row.attachment_url && (
        <section aria-label="Attachment">
          <h3 className="mb-1 text-sm font-semibold">Attachment</h3>
          <a href={row.attachment_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"><FileText className="size-4" />{row.attachment_name ?? 'Attachment'}</a>
        </section>
      )}
    </>
  );
}
