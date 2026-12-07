import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FormField } from '@/components/common/form-field';
import { FieldWrapper } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { ApiError } from '@/services/http/apiError';
import { useDocumentRequestMutations } from '@/hooks/queries/employee/useDocumentRequests';
import { formatOf } from '../constants/documentRequest.status';
import type { DocumentRequest, DocumentRequestItem } from '../types/documentRequest.types';
import { RequestFormDialog } from './RequestFormDialog';

type Errors = Partial<Record<'file' | 'issue_date' | 'expiry_date', string>>;
const MAX_MB = 10;

/**
 * Horilla "Upload File": the file (in the request's format and size), Issue Date and Expiry Date. With a file already
 * uploaded, leaving the picker empty keeps it and only changes the dates.
 */
export function DocumentUploadDialog({ item, request, onClose }: { item: DocumentRequestItem | null; request: DocumentRequest | undefined; onClose: () => void }) {
  const m = useDocumentRequestMutations();
  const [files, setFiles] = useState<File[]>([]);
  const [issue, setIssue] = useState('');
  const [expiry, setExpiry] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  useEffect(() => {
    if (!item) return;
    setFiles([]); setIssue(item.issue_date ?? ''); setExpiry(item.expiry_date ?? ''); setErrors({});
  }, [item]);
  const fmt = formatOf(request?.format ?? 'any');
  const maxMb = request?.max_size_mb ?? MAX_MB;

  const submit = async () => {
    if (!item) return;
    const e: Errors = {};
    if (!files.length && !item.file_url) e.file = 'Choose a file to upload';
    if (issue && expiry && expiry < issue) e.expiry_date = 'Expiry date must be on or after the issue date';
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      await m.upload.mutateAsync({ id: item.id, input: { file: files[0] ?? null, issue_date: issue, expiry_date: expiry, version: item.version } });
      toast.success(files.length ? 'Document uploaded.' : 'Document updated.');
      onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors);
      if (err instanceof ApiError && err.status === 409) onClose();
      toast.error(err instanceof Error ? err.message : 'Could not upload the document');
    }
  };

  return (
    <RequestFormDialog open={!!item} title={request ? `Upload ${request.title}` : 'Upload File'} busy={m.upload.isPending} addAnother={false} onSubmit={() => void submit()} onClose={onClose}>
      <FieldWrapper id="du-file" label="Document" required={!item?.file_url} error={errors.file} className="sm:col-span-2">
        <FileDrop id="du-file" files={files} onChange={(f) => { setFiles(f); setErrors((x) => ({ ...x, file: undefined })); }} types={fmt.types} accept={fmt.accept}
          maxBytes={maxMb * 1024 * 1024} maxFiles={1} invalid={!!errors.file} />
        <p className="mt-1 text-xs text-muted-foreground">
          {fmt.value === 'any' ? 'Any document type' : `${fmt.label} only`}, up to {maxMb} MB.{item?.file_url && ` Leave empty to keep ${item.file_name ?? 'the current file'}.`}
        </p>
      </FieldWrapper>
      <FormField type="date" name="issue_date" id="du-issue" label="Issue Date" value={issue} onChange={(v) => { setIssue(v); setErrors((x) => ({ ...x, issue_date: undefined })); }} error={errors.issue_date} />
      <FormField type="date" name="expiry_date" id="du-expiry" label="Expiry Date" value={expiry} onChange={(v) => { setExpiry(v); setErrors((x) => ({ ...x, expiry_date: undefined })); }} error={errors.expiry_date} />
    </RequestFormDialog>
  );
}
