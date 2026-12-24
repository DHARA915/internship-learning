import { useState } from 'react';
import { Briefcase, Clock, Filter as FilterIcon, MapPin, Users } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Badge } from '@/components/ui/badge';
import { FormField } from '@/components/common/form-field';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { richTextExcerpt, toRichHtml } from '@/components/common/rich-text';
import { AppliedFilters, FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { useListFilters } from '@/hooks/common/useListFilters';
import { APP_NAME } from '@/constants/app';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { formatTimeAgo } from '@/utils/date';
import { EMPLOYMENT_TYPE_LABEL } from '../constants/careers.options';
import { CAREER_FILTER_SECTIONS } from '../constants/careers.filters';
import { useCareerOpenings, useCareersLive } from '@/hooks/queries/careers/useCareerOpenings';
import type { CareerOpening, EmploymentType } from '../types/careers.types';
import { CareerApplyDialog } from '../components/CareerApplyDialog';
import { CareerDetailDrawer } from '../components/CareerDetailDrawer';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'careers';

/** `experience_min`/`max` as "1–4 years", "2+ years" or "Fresher", for a card that may have either, both or neither. */
function experienceLabel(opening: CareerOpening): string | null {
  const { experience_min: min, experience_max: max } = opening;
  if (min == null && max == null) return null;
  if (min != null && max != null) return `${min}–${max} yrs`;
  if (min != null) return `${min}+ yrs`;
  return `Up to ${max} yrs`;
}

/**
 * Recruitment → Open Recruitments: the public careers page. No login, no sidebar, no app layout — anyone with the
 * link can browse the open, published openings and apply. A submitted application lands directly in the candidates
 * table, managed by HR entirely through the existing Candidates page and Pipeline board.
 */
export default function CareersPage() {
  useDocumentTitle('Careers');
  const [search, setSearch] = useListValue<string>(LIST_KEY, 'search', '');
  const [applying, setApplying] = useState<CareerOpening | null>(null);
  const [viewing, setViewing] = useState<CareerOpening | null>(null);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const openings = useCareerOpenings({
    search: search.trim() || undefined, page: 1, per_page: 50,
    employment_type: (filters.employment_type as EmploymentType) || undefined,
    location: filters.location || undefined, experience: filters.experience || undefined, min_salary: filters.min_salary || undefined,
  });
  useCareersLive();
  // An opening that is taken down while someone is reading or applying to it is closed with it, instead of staying on screen.
  const listedIds = new Set((openings.data?.data ?? []).map((opening) => opening.id));
  const stillListed = (opening: CareerOpening | null) => (opening && (openings.isPending || listedIds.has(opening.id)) ? opening : null);
  const chips = describeFilters(CAREER_FILTER_SECTIONS, filters);

  return (
    <main className="min-h-dvh bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2 py-4">
            <BrandLogo size="sm" />
            <span className="text-lg font-bold text-foreground">{APP_NAME}</span>
          </div>
          <div>
            <span aria-current="page" className="inline-block border-b-2 border-primary py-5 text-sm font-semibold tracking-wide text-primary">Careers</span>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">Careers</p>
        <h1 className="mt-2 text-[32px] leading-10 font-bold text-foreground">Join our team</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-soft">Browse our open roles below and apply directly — no account needed.</p>

        <div className="mt-8 max-w-xl">
          <div className="flex flex-wrap items-center gap-3">
            <FormField type="search" name="careers-search" className="max-w-md flex-1" aria-label="Search by role or department" placeholder="Search by role or department" value={search} onChange={setSearch} inputClassName="sm:w-full" />
            <Button variant="outline" onClick={() => list.setFilterOpen(true)} className="gap-1.5">
              <FilterIcon className="size-4" /> Filter
            </Button>
          </div>
          {chips.length > 0 && (
            <div className="mt-3 [&>div]:justify-start">
              <AppliedFilters items={chips} onRemove={list.removeFilter} onClearAll={() => list.setFilters({})} />
            </div>
          )}
        </div>

        <div className="mt-10">
          {openings.isLoading
            ? <PageLoader inline />
            : (openings.data?.data.length ?? 0) === 0
              ? <EmptyState title="No open roles right now" icon={Briefcase}><p className="text-sm text-text-soft">Please check back later.</p></EmptyState>
              : (
                <div className="grid gap-6 sm:grid-cols-2">
                  {openings.data!.data.map((opening) => (
                    <article key={opening.id} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 shadow-card transition-shadow hover:shadow-md">
                      <div className="space-y-1">
                        <h2 className="text-base font-bold text-foreground">{opening.title}</h2>
                        <p className="text-sm text-text-soft">{opening.open_job_title}{opening.department_name ? ` · ${opening.department_name}` : ''}</p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-text-soft"><Clock className="size-3" /> Posted {formatTimeAgo(opening.created_at)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge tone="primary">{EMPLOYMENT_TYPE_LABEL[opening.employment_type]}</Badge>
                        {opening.location && <Badge tone="neutral"><MapPin className="size-3" /> {opening.location}</Badge>}
                        {experienceLabel(opening) && <Badge tone="neutral">{experienceLabel(opening)}</Badge>}
                        <Badge tone="neutral"><Users className="size-3" /> {opening.vacancies} {opening.vacancies === 1 ? 'opening' : 'openings'}</Badge>
                      </div>
                      {opening.description && <p className="line-clamp-3 text-sm text-text-body">{richTextExcerpt(toRichHtml(opening.description), 240)}</p>}
                      <div className="mt-auto flex gap-3 pt-2">
                        <Button variant="outline" onClick={() => setViewing(opening)}>View Details</Button>
                        <Button onClick={() => setApplying(opening)}>Apply Now</Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
        </div>
      </section>

      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Openings" sections={CAREER_FILTER_SECTIONS} values={filters}
        onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      <CareerDetailDrawer opening={stillListed(viewing)} onClose={() => setViewing(null)} onApply={() => { setApplying(viewing); setViewing(null); }} />
      <CareerApplyDialog opening={stillListed(applying)} onClose={() => setApplying(null)} onApplied={() => setApplying(null)} />
    </main>
  );
}
