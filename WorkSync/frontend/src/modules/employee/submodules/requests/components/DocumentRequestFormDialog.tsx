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
const fromRow = (g: DocumentRequest): Values => ({
  title: g.title, employee_ids: g.items.map((documentRequestItem) => String(documentRequestItem.employee.id)), format: g.format, max_size_mb: g.max_size_mb ? String(g.max_size_mb) : '', description: g.description ?? '',
});
function validate(v: Values): FormErrors<Values> {
  const e: FormErrors<Values> = {};
  if (!v.title.trim()) e.title = 'Title is required';
  if (!v.employee_ids.length) e.employee_ids = 'Select at least one employee';
  const mb = Number(v.max_size_mb);
  if (v.max_size_mb && (!Number.isInteger(mb) || mb < 1 || mb > 10)) e.max_size_mb = 'Enter a whole number from 1 to 10';
  return e;
}

/**
 * Horilla "Document Request" form: Title, Employees, Format, Max Size (MB) and Description. Editing sends the version it
 * showed, so a change someone else saved meanwhile is not overwritten: the form closes and the list reloads.
 */
export function DocumentRequestFormDialog({ target, onClose }: { target: DocumentRequestFormTarget; onClose: () => void }) {
  const m = useDocumentRequestMutations();
  const { data } = useDocumentRequestOptions(!!target);
  const save = useCallback(async (v: Values, id?: number) => {
    const version = target && target.mode === 'edit' ? target.row.version : undefined;
    try {
      await m.save.mutateAsync({
        id,
        input: { title: v.title.trim(), employee_ids: v.employee_ids.map(Number), format: v.format, max_size_mb: v.max_size_mb ? Number(v.max_size_mb) : null, description: v.description.trim() || null, version },
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) onClose();
      throw err;
    }
  }, [m.save, target, onClose]);
  const f = useRequestForm<Values, DocumentRequest>({ target, empty, fromRow, validate, save, noun: 'document request', onClose });

  // Employees already in the request stay listed even if they are now out of the options (archived).
  const options = useMemo(() => {
    const list = (data?.employees ?? []).map((event) => ({ value: String(event.id), label: personLabel(event) }));
    const known = new Set(list.map((currentList) => currentList.value));
    const kept = target?.mode === 'edit' ? target.row.items.filter((documentRequestItem) => !known.has(String(documentRequestItem.employee.id))).map((documentRequestItem) => ({ value: String(documentRequestItem.employee.id), label: personLabel(documentRequestItem.employee) })) : [];
    return [...list, ...kept];
  }, [data, target]);

  return (
    <RequestFormDialog open={!!target} title={f.editing ? 'Edit Document Request' : 'Document Request'} busy={f.busy} addAnother={!f.editing} onSubmit={(a) => void f.submit(a)} onClose={onClose}>
      <FormField type="text" name="title" id="dr-title" label="Title" required className="sm:col-span-2" value={f.values.title} onChange={(v) => f.set({ title: v })} error={f.errors.title} />
      <FormField type="multiselect" name="employee_ids" id="dr-employees" label="Employees" required placeholder="Search employees" className="sm:col-span-2"
        options={options} value={f.values.employee_ids} onChange={(v) => f.set({ employee_ids: v })} error={f.errors.employee_ids}
        helperText={f.editing ? 'An employee whose document is already approved or rejected cannot be removed.' : undefined} />
      <FormField type="select" name="format" id="dr-format" label="Format" required options={DOCUMENT_FORMATS.map((format) => ({ value: format.value, label: format.label }))}
        value={f.values.format} onChange={(v) => f.set({ format: v as DocumentFormat })} error={f.errors.format} />
      <FormField type="number" name="max_size_mb" id="dr-size" label="Max Size (MB)" placeholder="Up to 10" value={f.values.max_size_mb}
        onChange={(v) => f.set({ max_size_mb: v })} error={f.errors.max_size_mb} />
      <FormField type="textarea" name="description" id="dr-description" label="Description" className="sm:col-span-2" value={f.values.description}
        onChange={(v) => f.set({ description: v })} error={f.errors.description} />
    </RequestFormDialog>
  );
}
