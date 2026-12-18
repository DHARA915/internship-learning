import type { DetailAction, DetailFact } from '@/components/common/RecordDetailDialog';
import { factsFromColumns } from '@/components/common/recordDetail';
import type { Interview } from '../types/interview.types';
import { INTERVIEW_COLUMNS, INTERVIEW_PRIMARY_COLUMN } from './interview.columns';

/** What an interview's details window can start; each one closes the window first, then opens its own form or confirmation. */
export interface InterviewDetailHandlers {
  onClose: () => void;
  onReschedule: (interview: Interview) => void;
  onFeedback: (interview: Interview) => void;
  onCancel: (interview: Interview) => void;
  onDelete: (interview: Interview) => void;
}

/**
 * The details window data of an interview (the Interviews page and a candidate's Interviews tab): the facts, and what the viewer may do. `hideColumns` leaves columns
 * out (the candidate's own tab does not repeat the recruitment). Each panel member's feedback goes in below as the window's content.
 */
export function interviewDetail(viewed: Interview, handlers: InterviewDetailHandlers, hideColumns: string[] = []): { facts: DetailFact[]; actions: (DetailAction | false)[] } {
  return {
    facts: factsFromColumns([INTERVIEW_PRIMARY_COLUMN, ...INTERVIEW_COLUMNS.filter((column) => !hideColumns.includes(column.key))], viewed),
    actions: [
      viewed.can.edit && { label: 'Reschedule', onClick: () => { handlers.onClose(); handlers.onReschedule(viewed); } },
      viewed.can.feedback && { label: viewed.my_feedback ? 'Update My Feedback' : 'Give Feedback', onClick: () => { handlers.onClose(); handlers.onFeedback(viewed); } },
      viewed.can.cancel && { label: 'Cancel Interview', variant: 'destructive', onClick: () => { handlers.onClose(); handlers.onCancel(viewed); } },
      viewed.can.delete && { label: 'Delete', variant: 'destructive', onClick: () => handlers.onDelete(viewed) },
    ],
  };
}
