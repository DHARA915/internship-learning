import { useCallback, useMemo } from 'react';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { useDocumentRequestMutations, useDocumentRequestOptions } from '@/hooks/queries/employee/useDocumentRequests';
import { DOCUMENT_FORMATS } from '../constants/documentRequest.status';
import type { DocumentFormat, DocumentRequest } from '../types/documentRequest.types';
import { useRequestForm, type FormErrors, type RequestFormTarget } from '../hooks/useRequestForm';
import { RequestFormDialog } from './RequestFormDialog';
import { personLabel } from './personLabel';

export type DocumentRequestFormTarget = RequestFormTarget<DocumentRequest>;
interface Values { title: string; employee_ids: string[]; format: DocumentFormat; max_size_mb: string; description: string }

const empty = (): Values => ({ title: '', employee_ids: [], format: 'any', max_size_mb: '', description: '' });
const fromRow = (documentRequest: DocumentRequest): Values => ({
  title: documentRequest.title, employee_ids: documentRequest.items.map((documentRequestItem) => String(documentRequestItem.employee.id)), format: documentRequest.format, max_size_mb: documentRequest.max_size_mb ? String(documentRequest.max_size_mb) : '', description: documentRequest.description ?? '',
});
function validate(values: Values): FormErrors<Values> {
  const formErrors: FormErrors<Values> = {};
  if (!values.title.trim()) formErrors.title = 'Title is required';
  if (!values.employee_ids.length) formErrors.employee_ids = 'Select at least one employee';
  const maxMegabytes = Number(values.max_size_mb);
  if (values.max_size_mb && (!Number.isInteger(maxMegabytes) || maxMegabytes < 1 || maxMegabytes > 10)) formErrors.max_size_mb = 'Enter a whole number from 1 to 10';
  return formErrors;
}

/**
 * Horilla "Document Request" form: Title, Employees, Format, Max Size (MB) and Description. Editing sends the version it
 * showed, so a change someone else saved meanwhile is not overwritten: the form closes and the list reloads.
 */
export function DocumentRequestFormDialog({ target, onClose }: { target: DocumentRequestFormTarget; onClose: () => void }) {
  const mutations = useDocumentRequestMutations();
  const { data } = useDocumentRequestOptions(!!target);
  const save = useCallback(async (values: Values, id?: number) => {
    const version = target && target.mode === 'edit' ? target.row.version : undefined;
    try {
      await mutations.save.mutateAsync({
        id,
        input: { title: values.title.trim(), employee_ids: values.employee_ids.map(Number), format: values.format, max_size_mb: values.max_size_mb ? Number(values.max_size_mb) : null, description: values.description.trim() || null, version },
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) onClose();
      throw err;
    }
  }, [mutations.save, target, onClose]);
  const form = useRequestForm<Values, DocumentRequest>({ target, empty, fromRow, validate, save, noun: 'document request', onClose });

  // Employees already in the request stay listed even if they are now out of the options (archived).
  const options = useMemo(() => {
    const list = (data?.employees ?? []).map((event) => ({ value: String(event.id), label: personLabel(event) }));
    const known = new Set(list.map((currentList) => currentList.value));
    const kept = target?.mode === 'edit' ? target.row.items.filter((documentRequestItem) => !known.has(String(documentRequestItem.employee.id))).map((documentRequestItem) => ({ value: String(documentRequestItem.employee.id), label: personLabel(documentRequestItem.employee) })) : [];
    return [...list, ...kept];
  }, [data, target]);

  return (
    <RequestFormDialog open={!!target} title={form.editing ? 'Edit Document Request' : 'Document Request'} busy={form.busy} addAnother={!form.editing} onSubmit={(value) => void form.submit(value)} onClose={onClose}>
      <FormField type="text" name="title" id="dr-title" label="Title" required className="sm:col-span-2" value={form.values.title} onChange={(value) => form.set({ title: value })} error={form.errors.title} />
      <FormField type="multiselect" name="employee_ids" id="dr-employees" label="Employees" required placeholder="Search employees" className="sm:col-span-2"
        options={options} value={form.values.employee_ids} onChange={(values) => form.set({ employee_ids: values })} error={form.errors.employee_ids}
        helperText={form.editing ? 'An employee whose document is already approved or rejected cannot be removed.' : undefined} />
      <FormField type="select" name="format" id="dr-format" label="Format" required options={DOCUMENT_FORMATS.map((format) => ({ value: format.value, label: format.label }))}
        value={form.values.format} onChange={(value) => form.set({ format: value as DocumentFormat })} error={form.errors.format} />
      <FormField type="number" name="max_size_mb" id="dr-size" label="Max Size (MB)" placeholder="Up to 10" value={form.values.max_size_mb}
        onChange={(value) => form.set({ max_size_mb: value })} error={form.errors.max_size_mb} />
      <FormField type="textarea" name="description" id="dr-description" label="Description" className="sm:col-span-2" value={form.values.description}
        onChange={(value) => form.set({ description: value })} error={form.errors.description} />
    </RequestFormDialog>
  );
}
