import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Clock, MapPin, Users, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatTimeAgo } from '@/utils/date';
import { EMPLOYMENT_TYPE_LABEL } from '../constants/careers.options';
import type { CareerOpening } from '../types/careers.types';

/** "1 - 4 years", "1+ years", "Up to 4 years", or nothing. */
function experienceLabel(opening: CareerOpening): string | null {
  const { experience_min: min, experience_max: max } = opening;
  if (min == null && max == null) return null;
  if (min != null && max != null) return `${min}-${max} yrs`;
  if (min != null) return `${min}+ yrs`;
  return `Up to ${max} yrs`;
}

/** "₹6,00,000 - ₹12,00,000", "₹6,00,000+", "Up to ₹12,00,000", or nothing when neither is set. */
function salaryLabel(opening: CareerOpening): string | null {
  const { salary_min: min, salary_max: max } = opening;
  const amount = (value: number) => `₹${value.toLocaleString('en-IN')}`;
  if (min == null && max == null) return null;
  if (min != null && max != null) return `${amount(min)} - ${amount(max)}`;
  if (min != null) return `${amount(min)}+`;
  return `Up to ${amount(max!)}`;
}

/**
 * The opening-details drawer on the public careers page: slides in from the LEFT, unlike the shared `Sheet` (right-side,
 * authenticated-only convention). Kept local to this module, built directly on the same Radix Dialog primitives, rather
 * than changing the shared component.
 */
export function CareerDetailDrawer({ opening, onClose, onApply }: { opening: CareerOpening | null; onClose: () => void; onApply: () => void }) {
  return (
    <Dialog.Root open={!!opening} onOpenChange={(open) => !open && onClose()}>
      {opening && <Content opening={opening} onApply={onApply} />}
    </Dialog.Root>
  );
}

function Content({ opening, onApply }: { opening: CareerOpening; onApply: () => void }) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-backdrop data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <LeftDrawerContent title={opening.title}
        footer={<Button className="w-full" onClick={onApply}>Apply Now</Button>}>
        <div className="flex flex-col gap-4 px-5 py-4">
          <div>
            <p className="text-sm text-text-soft">{opening.open_job_title}{opening.department_name ? ` · ${opening.department_name}` : ''}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-text-soft"><Clock className="size-3" /> Posted {formatTimeAgo(opening.created_at)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="primary">{EMPLOYMENT_TYPE_LABEL[opening.employment_type]}</Badge>
            {opening.location && <Badge tone="neutral"><MapPin className="size-3" /> {opening.location}</Badge>}
            {experienceLabel(opening) && <Badge tone="neutral">{experienceLabel(opening)}</Badge>}
            {salaryLabel(opening) && <Badge tone="success">{salaryLabel(opening)}</Badge>}
            <Badge tone="neutral"><Users className="size-3" /> {opening.vacancies} {opening.vacancies === 1 ? 'opening' : 'openings'}</Badge>
          </div>
          {opening.description && (
            <div>
              <h3 className="text-sm font-bold text-foreground">Description</h3>
              <p className="mt-1 whitespace-pre-line text-sm text-text-body">{opening.description}</p>
            </div>
          )}
          {opening.requirements && (
            <div>
              <h3 className="text-sm font-bold text-foreground">Requirements</h3>
              <p className="mt-1 whitespace-pre-line text-sm text-text-body">{opening.requirements}</p>
            </div>
          )}
        </div>
      </LeftDrawerContent>
    </Dialog.Portal>
  );
}

function LeftDrawerContent({ title, children, footer, className, ...props }: ComponentPropsWithoutRef<typeof Dialog.Content> & {
  title: ReactNode; footer?: ReactNode;
}) {
  return (
    <Dialog.Content
      aria-describedby={undefined}
      className={cn('fixed inset-y-0 left-0 z-50 flex w-[420px] max-w-full flex-col bg-card text-foreground shadow-drawer',
        'data-[state=open]:animate-in data-[state=open]:slide-in-from-left', className)}
      {...props}
    >
      <div className="flex items-center justify-between px-5 py-4">
        <Dialog.Title className="text-[16.8px] font-bold">{title}</Dialog.Title>
        <Dialog.Close aria-label="Close" className="grid size-7 place-items-center rounded-full bg-surface-find text-text-label hover:text-foreground">
          <X className="size-3.5" />
        </Dialog.Close>
      </div>
      <div className="flex-1 overflow-y-auto">{children}</div>
      {footer && <div className="flex items-center justify-between border-t border-border px-5 py-4">{footer}</div>}
    </Dialog.Content>
  );
}
