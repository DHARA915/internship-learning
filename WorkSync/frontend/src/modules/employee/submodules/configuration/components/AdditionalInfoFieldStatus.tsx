import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { StatusToggle } from '@/components/common/StatusToggle';
import type { AdditionalInfoField } from '../types/configuration.types';

/**
 * The Status cell of Employee → Configuration → Additional Info Fields: an Active / Inactive switch for someone who may edit them, the badge for a viewer.
 * An inactive field is no longer asked on the employees' Additional Info tab; the values already saved stay.
 */
export function AdditionalInfoFieldStatus({ row }: { row: AdditionalInfoField }) {
  const { can } = usePermission();
  const { update } = useConfigurationMutations('additional-info-fields');
  const change = (isActive: boolean) => update.mutate({
    id: row.id,
    body: { name: row.name, field_type: row.field_type, help_text: row.help_text, options: row.options, is_required: row.is_required, is_active: isActive, sort_order: row.sort_order },
  }, {
    onSuccess: () => toast.success(isActive ? 'Additional Info Field made active.' : 'Additional Info Field made inactive: it is no longer asked on the Additional Info tab, and the values already saved stay.'),
    onError: (error) => toast.error(error.message),
  });
  return <StatusToggle active={row.is_active} name={row.name} canEdit={can(P.configTab['additional-info-fields'].edit)} busy={update.isPending} onChange={change} />;
}
