import { Clock, MapPin, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent } from '@/components/ui/sheet';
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

/** The opening-details drawer on the public careers page: slides in from the right, like every other drawer (the shared `Sheet`). */
export function CareerDetailDrawer({ opening, onClose, onApply }: { opening: CareerOpening | null; onClose: () => void; onApply: () => void }) {
  return (
    <Sheet open={!!opening} onOpenChange={(open) => !open && onClose()}>
      {opening && (
        <SheetContent title={opening.title} className="sm:w-[480px]" footer={<Button className="w-full" onClick={onApply}>Apply Now</Button>}>
          <div className="flex flex-col gap-6 px-5 pb-6 pt-2">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-foreground">{opening.open_job_title}{opening.department_name ? ` · ${opening.department_name}` : ''}</p>
              <p className="flex items-center gap-1.5 text-xs text-text-soft"><Clock className="size-3" /> Posted {formatTimeAgo(opening.created_at)}</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Badge tone="primary">{EMPLOYMENT_TYPE_LABEL[opening.employment_type]}</Badge>
              {opening.location && <Badge tone="neutral"><MapPin className="size-3" /> {opening.location}</Badge>}
              {experienceLabel(opening) && <Badge tone="neutral">{experienceLabel(opening)}</Badge>}
              {salaryLabel(opening) && <Badge tone="success">{salaryLabel(opening)}</Badge>}
              <Badge tone="neutral"><Users className="size-3" /> {opening.vacancies} {opening.vacancies === 1 ? 'opening' : 'openings'}</Badge>
            </div>
            {opening.description && (
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-foreground">Description</h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-text-body">{opening.description}</p>
              </section>
            )}
            {opening.requirements && (
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-foreground">Requirements</h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-text-body">{opening.requirements}</p>
              </section>
            )}
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
