import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { INTERVIEW_COLUMNS, INTERVIEW_PRIMARY_COLUMN } from '../constants/interview.columns';
import { InterviewFeedbackList } from './InterviewFeedbackList';
import type { Interview } from '../types/interview.types';

interface Props {
  rows: Interview[];
  viewed: Interview;
  onView: (id: number) => void;
  onClose: () => void;
  onReschedule: (interview: Interview) => void;
  onFeedback: (interview: Interview) => void;
  onCancel: (interview: Interview) => void;
  onDelete: (interview: Interview) => void;
  /** Columns left out of the facts (the candidate's own tab does not repeat the recruitment). */
  hideColumns?: string[];
}

/** An interview's details window (the Interviews page and a candidate's Interviews tab): the facts, what the viewer may do, and each panel member's feedback. */
export function InterviewDetailDialog({ rows, viewed, onView, onClose, onReschedule, onFeedback, onCancel, onDelete, hideColumns = [] }: Props) {
  return (
    <RecordDetailDialog title={viewed.candidate_name} size="lg" onClose={onClose} nav={detailNav(rows, viewed, onView)}
      facts={factsFromColumns([INTERVIEW_PRIMARY_COLUMN, ...INTERVIEW_COLUMNS.filter((column) => !hideColumns.includes(column.key))], viewed)}
      actions={[
        viewed.can.edit && { label: 'Reschedule', onClick: () => { onClose(); onReschedule(viewed); } },
        viewed.can.feedback && { label: viewed.my_feedback ? 'Update My Feedback' : 'Give Feedback', onClick: () => { onClose(); onFeedback(viewed); } },
        viewed.can.cancel && { label: 'Cancel Interview', variant: 'destructive' as const, onClick: () => { onClose(); onCancel(viewed); } },
        viewed.can.delete && { label: 'Delete', variant: 'destructive' as const, onClick: () => onDelete(viewed) },
      ]}
    >
      <InterviewFeedbackList interview={viewed} />
    </RecordDetailDialog>
  );
}
