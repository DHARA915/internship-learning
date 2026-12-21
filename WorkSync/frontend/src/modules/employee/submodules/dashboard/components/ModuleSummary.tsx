import { Building2, CircleCheckBig, CircleX, Monitor, Smartphone, type LucideIcon, Wallet } from 'lucide-react';
import { StatCard, type StatTone } from '@/components/common/dashboard';
import type { ModuleCard } from '../types/dashboard.types';

/** Same icon as that module's own sidebar entry, so the two never feel like different things. */
const ICON: Record<string, LucideIcon> = { attendance: CircleCheckBig, leave: CircleX, assets: Monitor, payroll: Wallet, recruitment: Smartphone, project: Building2 };
const TONE: Record<string, StatTone> = { attendance: 'green', leave: 'red', assets: 'blue', payroll: 'amber', recruitment: 'purple', project: 'blue' };

/** A headline number from every other module the viewer may open — across WorkSync, not just this one. */
export function ModuleSummary({ modules }: { modules: ModuleCard[] }) {
  if (!modules.length) return null;
  return (
    <div className="mb-5">
      <p className="mb-2 text-[11px] font-semibold tracking-wider text-text-soft uppercase">Across WorkSync</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((card) => <StatCard key={card.key} label={card.label} value={card.value} hint={card.hint} to={card.to} icon={ICON[card.key] ?? Building2} tone={TONE[card.key]} />)}
      </div>
    </div>
  );
}
