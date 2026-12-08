import { useMemo } from 'react';
import { toast } from 'sonner';
import { SettingsFormDialog, type SettingsValues } from '@/components/common/settings-list';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { CONFIG, toBody, toFormValues, type ConfigOptions } from '../constants/configuration.config';
import type { ConfigType } from '../types/configuration.types';

interface Props {
  /** Which Configuration list: 'shifts', 'work-types', 'rotating-shifts', 'rotating-work-types' … */
  type: ConfigType;
  open: boolean;
  onClose: () => void;
  /** The new row's id, so the form that opened this can pick it. */
  onCreated?: (id: number | undefined) => void;
}

/**
 * The Configuration "Create ..." window (same fields and rules as Employee → Configuration), opened from another form's
 * "Create ..." option at the end of a list (a shift, a work type, a rotation). The lists refresh when it saves.
 */
export function CreateConfigItemDialog({ type, open, onClose, onCreated }: Props) {
  const cfg = CONFIG[type];
  const { data: lookups } = useEmployeeLookups();
  const { create } = useConfigurationMutations(type);
  const fields = useMemo(() => {
    const options: ConfigOptions = {
      shifts: (lookups?.shifts ?? []).map((value) => ({ value: String(value.id), label: value.name })),
      workTypes: (lookups?.workTypes ?? []).map((item) => ({ value: String(item.id), label: item.name })),
    };
    return cfg.fields(options, false);
  }, [cfg, lookups]);

  const submit = async (values: SettingsValues) => {
    const made = (await create.mutateAsync(toBody(fields, values))) as { id?: number } | undefined;
    toast.success(`${cfg.noun} created successfully.`);
    onCreated?.(made?.id);
  };

  return (
    <SettingsFormDialog open={open} onClose={onClose} resetKey={`create-${type}`} title={`Create ${cfg.formNoun ?? cfg.noun}`}
      fields={fields} steps={cfg.steps} idPrefix={`create-${type}`} initialValues={toFormValues(fields)} onSubmit={submit} />
  );
}
