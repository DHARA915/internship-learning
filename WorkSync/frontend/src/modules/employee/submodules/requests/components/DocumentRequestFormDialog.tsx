import { useCallback, useMemo } from 'react';
import { Controller } from 'react-hook-form';
import { ControlledField } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees, withWorkInfo } from '@/hooks/queries/employee/usePickerEmployees';
import { ApiError } from '@/services/http/apiError';
import { useDocumentRequestMutations, useDocumentRequestOptions } from '@/hooks/queries/employee/useDocumentRequests';
import { DOCUMENT_FORMATS } from '../constants/documentRequest.status';
import type { DocumentRequest } from '../types/documentRequest.types';
import { useRequestForm, type RequestFormTarget } from '../hooks/useRequestForm';
import { documentRequestSchema, type DocumentRequestValues } from '../schemas/request.schema';
import { RequestFormDialog } from './RequestFormDialog';

export type DocumentRequestFormTarget = RequestFormTarget<DocumentRequest>;
const empty = (): DocumentRequestValues => ({ title: '', employee_ids: [], format: 'any', max_size_mb: '', description: '' });
const fromRow = (documentRequest: DocumentRequest): DocumentRequestValues => ({
  title: documentRequest.title, employee_ids: documentRequest.items.map((documentRequestItem) => String(documentRequestItem.employee.id)), format: documentRequest.format, max_size_mb: documentRequest.max_size_mb ? String(documentRequest.max_size_mb) : '', description: documentRequest.description ?? '',
});
/**
 * Horilla "Document Request" form: Title, Employees, Format, Max Size (MB) and Description. Editing sends the version it
 * showed, so a change someone else saved meanwhile is not overwritten: the form closes and the list reloads.
 */
export function DocumentRequestFormDialog({ target, onClose }: { target: DocumentRequestFormTarget; onClose: () => void }) {
  const mutations = useDocumentRequestMutations();
  const { data } = useDocumentRequestOptions(!!target);
  const save = useCallback(async (values: DocumentRequestValues, id?: number) => {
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
  const request = useRequestForm<DocumentRequestValues, DocumentRequest>({ target, schema: documentRequestSchema, empty, fromRow, save, noun: 'document request', onClose });

  const scopedEmployees = usePickerEmployees(target ? PERMISSIONS.documentRequest.create : undefined);
  // Employees already in the request stay listed even if they are now out of the options (archived).
  const employees = useMemo(() => {
    const list = withWorkInfo(data?.employees ?? [], scopedEmployees);
    const known = new Set(list.map((employee) => employee.id));
    const kept = target?.mode === 'edit' ? target.row.items.filter((documentRequestItem) => !known.has(documentRequestItem.employee.id)).map((documentRequestItem) => documentRequestItem.employee) : [];
    return [...list, ...withWorkInfo(kept, scopedEmployees)];
  }, [data, target, scopedEmployees]);

  return (
    <RequestFormDialog open={!!target} title={request.editing ? 'Edit Document Request' : 'Document Request'} busy={request.busy} addAnother={!request.editing} onSubmit={(value) => void request.submit(value)} onClose={onClose}>
      <ControlledField control={request.form.control} name="title" type="text" id="dr-title" label="Title" required className="sm:col-span-2" />
      <Controller control={request.form.control} name="employee_ids" render={({ field, fieldState }) => (
        <EmployeesField id="dr-employees" required className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
          helperText={request.editing ? 'An employee whose document is already approved or rejected cannot be removed.' : undefined} />
      )} />
      <ControlledField control={request.form.control} name="format" type="select" id="dr-format" label="Format" required options={DOCUMENT_FORMATS.map((format) => ({ value: format.value, label: format.label }))} />
      <ControlledField control={request.form.control} name="max_size_mb" type="number" id="dr-size" label="Max Size (MB)" placeholder="Up to 10" />
      <ControlledField control={request.form.control} name="description" type="textarea" id="dr-description" label="Description" className="sm:col-span-2" />
    </RequestFormDialog>
  );
}
