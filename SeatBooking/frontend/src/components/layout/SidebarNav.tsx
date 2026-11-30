import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import type { NavItem } from './navigation';

export function SidebarNav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {items.map(({ label, to, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate}
          className={({ isActive }) => cn('flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
            isActive ? 'bg-brand-soft text-brand' : 'text-muted-foreground hover:bg-tertiary hover:text-foreground')}>
          <Icon className="size-5" />{label}
        </NavLink>
      ))}
    </nav>
  );
}
