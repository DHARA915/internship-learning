import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDialog } from '@/components/common/ActionDialog';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useFaqMutations } from '@/hooks/queries/employee/useFaq';
import type { Faq } from '../../types/faq.types';
import { FaqList } from './FaqList';
import { FaqFormDialog } from './FaqFormDialog';

interface Props {
  faqs: Faq[];
  empty: string;
  showCategory?: boolean;
  /** Category new FAQs go into; with `creating` the create dialog is open. */
  categoryId?: number;
  creating?: boolean;
  onCreateClose?: () => void;
}

/** FAQ accordion with Edit / Delete per permission, plus the FAQ form and delete confirmation. */
export function FaqManagedList({ faqs, empty, showCategory, categoryId = 0, creating, onCreateClose }: Props) {
  const { can } = usePermission();
  const { removeFaq } = useFaqMutations();
  const [editing, setEditing] = useState<Faq | null>(null);
  const [deleting, setDeleting] = useState<Faq | null>(null);

  const runDelete = () => deleting && removeFaq.mutate(deleting.id, {
    onSuccess: () => toast.success('FAQ deleted successfully.'),
    onError: (err) => toast.error(err.message),
    onSettled: () => setDeleting(null),
  });

  return (
    <>
      <FaqList faqs={faqs} empty={empty} showCategory={showCategory}
        onEdit={can(PERMISSIONS.faq.edit) ? setEditing : undefined}
        onDelete={can(PERMISSIONS.faq.delete) ? setDeleting : undefined} />
      <FaqFormDialog target={creating ? 'new' : editing} categoryId={categoryId}
        onClose={() => { setEditing(null); onCreateClose?.(); }} />
      <ActionDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)} busy={removeFaq.isPending}
        message={deleting ? `Are you sure you want to delete the FAQ "${deleting.question}"? This cannot be undone.` : ''} confirmLabel="Delete" onConfirm={runDelete} />
    </>
  );
}
