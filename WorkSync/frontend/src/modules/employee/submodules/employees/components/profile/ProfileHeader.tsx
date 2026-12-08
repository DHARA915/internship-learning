import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Briefcase, Building2, ChevronLeft, ChevronRight, Mail, Phone, Send } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { paths } from '@/routes/paths';
import type { EmployeeDetail } from '../../types/employee.types';

interface Props {
  detail: EmployeeDetail; prevId?: number; nextId?: number;
  /** ⚙ menu (Edit / Archive / Delete), between Back and ‹ ›. */
  settings?: ReactNode;
}

const chip = 'inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs font-medium text-foreground';
const iconBox = 'grid size-7 shrink-0 place-items-center rounded-md bg-accent text-primary';
const navBtn = 'size-9 rounded-none border-0 text-foreground hover:bg-accent hover:text-primary disabled:opacity-40';

/** Horilla profile header: photo, name (badge), position / department chips, email + phone, Back · settings · ‹ ›. */
export function ProfileHeader({ detail, prevId, nextId, settings }: Props) {
  const navigate = useNavigate();
  const { employee: employee, summary: summary } = detail;
  const position = summary.job_position && summary.department ? `${summary.job_position} - (${summary.department})` : summary.job_position;
  return (
    <section aria-label="Employee summary" className="relative flex flex-wrap items-start gap-5 overflow-hidden rounded-xl bg-card px-6 pt-7 pb-6 shadow-card">
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/70 to-primary/20" />
      <span className="rounded-[14px] border-2 border-primary-line p-0.5">
        <Avatar size="profile" shape="square" src={employee.photo_url} alt={summary.full_name} status={employee.is_active ? 'online' : 'offline'} />
      </span>
      <div className="flex min-w-[260px] flex-1 flex-col gap-2.5">
        <h1 className="text-xl font-semibold">{summary.full_name}{employee.badge_id && ` (${employee.badge_id})`}</h1>
        <div className="flex flex-wrap gap-2">
          {position && <span className={chip}><Briefcase className="size-3.5 text-primary" />{position}</span>}
          {summary.department && <span className={chip}><Building2 className="size-3.5 text-primary" />{summary.department}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          {summary.email && (
            <span className="inline-flex items-center gap-2.5">
              <span className={iconBox}><Mail className="size-3.5" /></span>{summary.email}
              <a href={`mailto:${summary.email}`} aria-label={`Send email to ${summary.full_name}`} className="text-primary hover:text-primary-hover"><Send className="size-3.5" /></a>
            </span>
          )}
          {summary.phone && (
            <a href={`tel:${summary.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-2.5 hover:text-primary">
              <span className={iconBox}><Phone className="size-3.5" /></span>{summary.phone}
            </a>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button asChild variant="muted" className="h-9 px-3.5 text-sm">
          <Link to={paths.employee.list()}><ArrowLeft className="size-4" /> Back</Link>
        </Button>
        {settings}
        <div className="flex overflow-hidden rounded-lg border border-border bg-card">
          <Button variant="ghost" size="icon" aria-label="Previous employee" disabled={!prevId} onClick={() => prevId && navigate(paths.employee.view(prevId))} className={navBtn}><ChevronLeft className="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="Next employee" disabled={!nextId} onClick={() => nextId && navigate(paths.employee.view(nextId))} className={`${navBtn} border-l border-border`}><ChevronRight className="size-4" /></Button>
        </div>
      </div>
    </section>
  );
}
