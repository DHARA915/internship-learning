import { Briefcase, CalendarClock, Clock, GraduationCap, IndianRupee, MapPin, Users, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { RichTextView, toRichHtml } from '@/components/common/rich-text';
import { formatDate, formatTimeAgo } from '@/utils/date';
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

const CLOSING_SOON_DAYS = 7;

/** Whole days from today to the closing date (0 = closes today), or null when the opening has no closing date. */
function daysLeft(closingDate: string | null): number | null {
  if (!closingDate) return null;
  const startOfToday = new Date(new Date().toDateString()).getTime();
  return Math.round((new Date(`${closingDate}T00:00:00`).getTime() - startOfToday) / 86_400_000);
}

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0">
        <dt className="text-[11px] font-medium tracking-wide text-text-soft uppercase">{label}</dt>
        <dd className="mt-0.5 text-sm font-medium break-words text-foreground">{children}</dd>
      </div>
    </div>
  );
}

/**
 * The opening-details drawer on the public careers page: slides in from the right, like every other drawer (the shared `Sheet`). The role at a glance
 * (type, place, experience, pay, openings, last day to apply), then what the job is and what it asks for.
 */
export function CareerDetailDrawer({ opening, onClose, onApply }: { opening: CareerOpening | null; onClose: () => void; onApply: () => void }) {
  const left = opening ? daysLeft(opening.closing_date) : null;
  return (
    <Sheet open={!!opening} onOpenChange={(open) => !open && onClose()}>
      {opening && (
        <SheetContent title={opening.title} className="sm:w-[520px]" footer={<Button className="w-full" onClick={onApply}>Apply Now</Button>}>
          <div className="flex flex-col gap-6 px-5 pb-6 pt-2">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-foreground">{opening.open_job_title}{opening.department_name ? ` · ${opening.department_name}` : ''}</p>
              <p className="flex items-center gap-1.5 text-xs text-text-soft"><Clock className="size-3" /> Posted {formatTimeAgo(opening.created_at)}</p>
              {left !== null && left <= CLOSING_SOON_DAYS && left >= 0 && (
                <Badge tone="warning">{left === 0 ? 'Closes today' : `Closes in ${left} ${left === 1 ? 'day' : 'days'}`}</Badge>
              )}
            </div>

            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Fact icon={Briefcase} label="Job type">{EMPLOYMENT_TYPE_LABEL[opening.employment_type]}</Fact>
              {opening.location && <Fact icon={MapPin} label="Location">{opening.location}</Fact>}
              {experienceLabel(opening) && <Fact icon={GraduationCap} label="Experience">{experienceLabel(opening)}</Fact>}
              {salaryLabel(opening) && <Fact icon={IndianRupee} label="Salary">{salaryLabel(opening)}</Fact>}
              <Fact icon={Users} label="Openings">{opening.vacancies}</Fact>
              {opening.closing_date && <Fact icon={CalendarClock} label="Apply before">{formatDate(opening.closing_date)}</Fact>}
            </dl>

            {opening.description && (
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-foreground">About the role</h3>
                <RichTextView html={toRichHtml(opening.description)} className="leading-relaxed text-text-body" />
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
