import { useCallback, useMemo } from 'react';
import { FormField } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees, withWorkInfo } from '@/hooks/queries/employee/usePickerEmployees';
import { ApiError } from '@/services/http/apiError';
import { useDocumentRequestMutations, useDocumentRequestOptions } from '@/hooks/queries/employee/useDocumentRequests';
import { DOCUMENT_FORMATS } from '../constants/documentRequest.status';
import type { DocumentFormat, DocumentRequest } from '../types/documentRequest.types';
import { useRequestForm, type FormErrors, type RequestFormTarget } from '../hooks/useRequestForm';
import { RequestFormDialog } from './RequestFormDialog';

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

  const scopedEmployees = usePickerEmployees(target ? PERMISSIONS.documentRequest.create : undefined);
  // Employees already in the request stay listed even if they are now out of the options (archived).
  const employees = useMemo(() => {
    const list = withWorkInfo(data?.employees ?? [], scopedEmployees);
    const known = new Set(list.map((employee) => employee.id));
    const kept = target?.mode === 'edit' ? target.row.items.filter((documentRequestItem) => !known.has(documentRequestItem.employee.id)).map((documentRequestItem) => documentRequestItem.employee) : [];
    return [...list, ...withWorkInfo(kept, scopedEmployees)];
  }, [data, target, scopedEmployees]);

  return (
    <RequestFormDialog open={!!target} title={form.editing ? 'Edit Document Request' : 'Document Request'} busy={form.busy} addAnother={!form.editing} onSubmit={(value) => void form.submit(value)} onClose={onClose}>
      <FormField type="text" name="title" id="dr-title" label="Title" required className="sm:col-span-2" value={form.values.title} onChange={(value) => form.set({ title: value })} error={form.errors.title} />
      <EmployeesField id="dr-employees" required className="sm:col-span-2" employees={employees} value={form.values.employee_ids} error={form.errors.employee_ids} onChange={(ids) => form.set({ employee_ids: ids })}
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
