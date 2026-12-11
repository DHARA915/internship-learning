import { useEffect, useRef } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { ApiError } from '@/services/http/apiError';
import { useDocumentRequestMutations } from '@/hooks/queries/employee/useDocumentRequests';
import { formatOf } from '../constants/documentRequest.status';
import { documentUploadSchema, type DocumentUploadValues } from '../schemas/request.schema';
import type { DocumentRequest, DocumentRequestItem } from '../types/documentRequest.types';
import { RequestFormDialog } from './RequestFormDialog';

const MAX_MB = 10;

/**
 * Horilla "Upload File": the file (in the request's format and size), Issue Date and Expiry Date. With a file already
 * uploaded, leaving the picker empty keeps it and only changes the dates.
 */
export function DocumentUploadDialog({ item, request, onClose }: { item: DocumentRequestItem | null; request: DocumentRequest | undefined; onClose: () => void }) {
  const mutations = useDocumentRequestMutations();
  // Whether a saved file already exists decides if the picker is required, so the resolver reads it when the form is validated.
  const hasSavedFile = useRef(false);
  const resolver: Resolver<DocumentUploadValues> = (values, context, options) => zodResolver(documentUploadSchema(hasSavedFile.current))(values, context, options);
  const { control, handleSubmit, reset, setError } = useForm<DocumentUploadValues>({ resolver, defaultValues: { file: [], issue_date: '', expiry_date: '' } });
  useEffect(() => {
    if (!item) return;
    hasSavedFile.current = !!item.file_url;
    reset({ file: [], issue_date: item.issue_date ?? '', expiry_date: item.expiry_date ?? '' });
  }, [item, reset]);
  const fmt = formatOf(request?.format ?? 'any');
  const maxMb = request?.max_size_mb ?? MAX_MB;

  const submit = handleSubmit(async (values) => {
    if (!item) return;
    const file = values.file[0] ?? null;
    try {
      await mutations.upload.mutateAsync({ id: item.id, input: { file, issue_date: values.issue_date, expiry_date: values.expiry_date, version: item.version } });
      toast.success(values.file.length ? 'Document uploaded.' : 'Document updated.');
      onClose();
    } catch (error) {
      setServerErrors(error, setError);
      if (error instanceof ApiError && error.status === 409) onClose();
      toast.error(error instanceof Error ? error.message : 'Could not upload the document');
    }
  });

  return (
    <RequestFormDialog open={!!item} title={request ? `Upload ${request.title}` : 'Upload File'} busy={mutations.upload.isPending} addAnother={false} onSubmit={() => void submit()} onClose={onClose}>
      <Controller control={control} name="file" render={({ field, fieldState }) => (
        <FieldWrapper id="du-file" label="Document" required={!item?.file_url} error={fieldState.error?.message} className="sm:col-span-2">
          <FileDrop id="du-file" files={field.value} onChange={field.onChange} types={fmt.types} accept={fmt.accept} maxBytes={maxMb * 1024 * 1024} maxFiles={1} invalid={!!fieldState.error} />
          <p className="mt-1 text-xs text-muted-foreground">
            {fmt.value === 'any' ? 'Any document type' : `${fmt.label} only`}, up to {maxMb} MB.{item?.file_url && ` Leave empty to keep ${item.file_name ?? 'the current file'}.`}
          </p>
        </FieldWrapper>
      )} />
      <ControlledField control={control} name="issue_date" type="date" id="du-issue" label="Issue Date" />
      <ControlledField control={control} name="expiry_date" type="date" id="du-expiry" label="Expiry Date" />
    </RequestFormDialog>
  );
}
