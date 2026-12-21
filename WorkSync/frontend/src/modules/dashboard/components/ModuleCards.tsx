import { Building2, CircleCheckBig, CircleX, Monitor, Smartphone, type LucideIcon, Wallet } from 'lucide-react';
import { StatCard, type StatTone } from '@/components/common/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import type { ModuleCard } from '../types/mainDashboard.types';

/** Same icon as that module's own sidebar entry, so the two never feel like different things. */
const ICON: Record<string, LucideIcon> = { attendance: CircleCheckBig, leave: CircleX, assets: Monitor, payroll: Wallet, recruitment: Smartphone, project: Building2 };
const TONE: Record<string, StatTone> = { attendance: 'green', leave: 'red', assets: 'blue', payroll: 'amber', recruitment: 'purple', project: 'blue' };

/** A headline number from every module the viewer may open. */
export function ModuleCards({ modules }: { modules: ModuleCard[] }) {
  if (!modules.length) return <EmptyState title="No modules to show yet"><p className="text-sm text-text-soft">Once you are given access to a module, its summary appears here.</p></EmptyState>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {modules.map((card) => <StatCard key={card.key} label={card.label} value={card.value} hint={card.hint} to={card.to} icon={ICON[card.key] ?? Building2} tone={TONE[card.key]} />)}
    </div>
  );
}
