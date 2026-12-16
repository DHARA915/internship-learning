import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledDigitsField, ControlledField, setServerErrors } from '@/components/common/form-field';
import { ZIP_MAX_LENGTH } from '@/utils/zipCode';
import { useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import { companySchema, type CompanyValues } from '../schemas/company.schema';
import type { Company } from '../types/organization.types';

const EMPTY: CompanyValues = { name: '', address: '', country: '', state: '', city: '', zip: '', is_hq: false };
const valuesOf = (company: Company): CompanyValues => ({
  name: company.name, address: company.address ?? '', country: company.country ?? '', state: company.state ?? '',
  city: company.city ?? '', zip: company.zip ?? '', is_hq: company.is_hq,
});

/** Settings → Organization → Companies: name, address and whether this one is the headquarters. */
export function CompanyFormDialog({ target, onClose }: { target: 'new' | Company | null; onClose: () => void }) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useOrganizationMutations('companies');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<CompanyValues>({ resolver: zodResolver(companySchema), defaultValues: EMPTY }, { key: target === 'new' ? 'company' : null });

  useEffect(() => {
    if (target) reset(editing ? valuesOf(editing) : applyDraft(EMPTY));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    const body = {
      name: values.name.trim(), address: values.address.trim() || null, country: values.country.trim() || null,
      state: values.state.trim() || null, city: values.city.trim() || null, zip: values.zip.trim() || null, is_hq: values.is_hq,
    };
    try {
      if (editing) await update.mutateAsync({ id: editing.id, body });
      else await create.mutateAsync(body);
      toast.success(editing ? 'Company updated successfully.' : 'Company created successfully.');
      if (!editing) clearDraft();
      if (another) reset(EMPTY); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the company', { duration: 8000 });
    }
  })();
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent size="lg" title={editing ? 'Update Company' : 'Create Company'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" label="Company" required maxLength={100} className="sm:col-span-2" />
            <ControlledField control={control} name="address" type="text" label="Address" maxLength={255} className="sm:col-span-2" />
            <ControlledField control={control} name="country" type="text" label="Country" maxLength={100} />
            <ControlledField control={control} name="state" type="text" label="State" maxLength={100} />
            <ControlledField control={control} name="city" type="text" label="City" maxLength={100} />
            <ControlledDigitsField control={control} name="zip" label="Zip" maxLength={ZIP_MAX_LENGTH} autoComplete="postal-code" />
            <ControlledField control={control} name="is_hq" type="checkbox" label="Headquarters"
              helperText="Only one company can be the headquarters; choosing this one moves it here." className="sm:col-span-2" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
