import { useState } from 'react';
import { Briefcase, MapPin, Search, Users } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { APP_NAME } from '@/constants/app';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { EMPLOYMENT_TYPE_LABEL } from '../constants/careers.options';
import { useCareerOpenings } from '../hooks/useCareerOpenings';
import type { CareerOpening } from '../types/careers.types';
import { CareerApplyDialog } from '../components/CareerApplyDialog';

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
  const [search, setSearch] = useState('');
  const [applying, setApplying] = useState<CareerOpening | null>(null);
  const openings = useCareerOpenings({ search: search.trim() || undefined, page: 1, per_page: 50 });

  return (
    <main className="min-h-dvh bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" />
            <span className="text-lg font-bold text-foreground">{APP_NAME}</span>
          </div>
          <span className="text-sm text-text-soft">Careers</span>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <h1 className="text-[28px] leading-9 font-bold text-foreground">Join our team</h1>
        <p className="mt-2 max-w-2xl text-sm text-text-soft">Browse our open roles below and apply directly — no account needed.</p>

        <div className="relative mt-6 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-soft" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by role or department" className="pl-9" />
        </div>

        <div className="mt-8">
          {openings.isLoading
            ? <PageLoader inline />
            : (openings.data?.data.length ?? 0) === 0
              ? <EmptyState title="No open roles right now" icon={Briefcase}><p className="text-sm text-text-soft">Please check back later.</p></EmptyState>
              : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {openings.data!.data.map((opening) => (
                    <article key={opening.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
                      <div>
                        <h2 className="text-base font-bold text-foreground">{opening.title}</h2>
                        <p className="text-sm text-text-soft">{opening.open_job_title}{opening.department_name ? ` · ${opening.department_name}` : ''}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge tone="primary">{EMPLOYMENT_TYPE_LABEL[opening.employment_type]}</Badge>
                        {opening.location && <Badge tone="neutral"><MapPin className="size-3" /> {opening.location}</Badge>}
                        {experienceLabel(opening) && <Badge tone="neutral">{experienceLabel(opening)}</Badge>}
                        <Badge tone="neutral"><Users className="size-3" /> {opening.vacancies} {opening.vacancies === 1 ? 'opening' : 'openings'}</Badge>
                      </div>
                      {opening.description && <p className="line-clamp-3 text-sm text-text-body">{opening.description}</p>}
                      <Button className="mt-auto self-start" onClick={() => setApplying(opening)}>Apply Now</Button>
                    </article>
                  ))}
                </div>
              )}
        </div>
      </section>

      <CareerApplyDialog opening={applying} onClose={() => setApplying(null)} onApplied={() => setApplying(null)} />
    </main>
  );
}
