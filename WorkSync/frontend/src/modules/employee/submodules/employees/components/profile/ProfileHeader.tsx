import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Briefcase, Building2, ChevronLeft, ChevronRight, Mail, Phone, Send, Settings } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { paths } from '@/routes/paths';
import type { EmployeeDetail } from '../../types/employee.types';

interface Props { detail: EmployeeDetail; prevId?: number; nextId?: number }

const chip = 'inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs font-medium text-foreground';
const iconBox = 'grid size-7 shrink-0 place-items-center rounded-md bg-accent text-primary';
const navBtn = 'grid size-9 place-items-center text-foreground transition-colors hover:bg-accent hover:text-primary disabled:pointer-events-none disabled:opacity-40';

/** Horilla profile header: photo, name (badge), position / department chips, email + phone, Back · settings · ‹ ›. */
export function ProfileHeader({ detail, prevId, nextId }: Props) {
  const navigate = useNavigate();
  const { employee: e, summary: s } = detail;
  const position = s.job_position && s.department ? `${s.job_position} - (${s.department})` : s.job_position;
  return (
    <section aria-label="Employee summary" className="relative flex flex-wrap items-start gap-5 overflow-hidden rounded-xl bg-card px-6 pt-7 pb-6 shadow-card">
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/70 to-primary/20" />
      <span className="rounded-[14px] border-2 border-primary-line p-0.5">
        <Avatar size="profile" shape="square" src={e.photo_url} alt={s.full_name} status={e.is_active ? 'online' : 'offline'} />
      </span>
      <div className="flex min-w-[260px] flex-1 flex-col gap-2.5">
        <h1 className="text-xl font-semibold">{s.full_name}{e.badge_id && ` (${e.badge_id})`}</h1>
        <div className="flex flex-wrap gap-2">
          {position && <span className={chip}><Briefcase className="size-3.5 text-primary" />{position}</span>}
          {s.department && <span className={chip}><Building2 className="size-3.5 text-primary" />{s.department}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          {s.email && (
            <span className="inline-flex items-center gap-2.5">
              <span className={iconBox}><Mail className="size-3.5" /></span>{s.email}
              <a href={`mailto:${s.email}`} aria-label={`Send email to ${s.full_name}`} className="text-primary hover:text-primary-hover"><Send className="size-3.5" /></a>
            </span>
          )}
          {s.phone && (
            <a href={`tel:${s.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-2.5 hover:text-primary">
              <span className={iconBox}><Phone className="size-3.5" /></span>{s.phone}
            </a>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Link to={paths.employee.list()} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium hover:border-primary-line hover:text-primary">
          <ArrowLeft className="size-4" /> Back
        </Link>
        <Link to={paths.employee.edit(e.id)} aria-label="Edit employee" title="Edit employee"
          className="grid size-9 place-items-center rounded-lg border border-border bg-card hover:border-primary-line hover:text-primary">
          <Settings className="size-4" />
        </Link>
        <div className="flex overflow-hidden rounded-lg border border-border bg-card">
          <button type="button" aria-label="Previous employee" disabled={!prevId} onClick={() => prevId && navigate(paths.employee.view(prevId))} className={navBtn}><ChevronLeft className="size-4" /></button>
          <button type="button" aria-label="Next employee" disabled={!nextId} onClick={() => nextId && navigate(paths.employee.view(nextId))} className={`${navBtn} border-l border-border`}><ChevronRight className="size-4" /></button>
        </div>
      </div>
    </section>
  );
}
