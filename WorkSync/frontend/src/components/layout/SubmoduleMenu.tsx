import { Link, useLocation } from 'react-router';
import { EllipsisVertical } from 'lucide-react';
import { cn } from '@/lib/cn';
import { isChildActive, moduleForPath, visibleNavigation } from '@/config/navigation';
import { usePermission } from '@/hooks/auth/usePermission';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

/**
 * Phones / tablets (no hover flyout): ⋮ above the page title lists the current module's submodules.
 * Hidden on desktop, where the sidebar flyout does this.
 */
export function SubmoduleMenu() {
  const { pathname } = useLocation();
  const { can } = usePermission();
  const module = moduleForPath(pathname, visibleNavigation(can));
  if (!module?.children) return null;
  return (
    <div className="mb-3 flex lg:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={`${module.label} menu`} title={`${module.label} menu`}
          className="grid size-8 place-items-center rounded-lg border border-border bg-card text-foreground shadow-card hover:border-primary-line hover:text-primary data-[state=open]:border-primary-line data-[state=open]:text-primary">
          <EllipsisVertical className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-max max-w-[calc(100vw-32px)] p-1.5">
          {module.children.map((navChild) => {
            const active = isChildActive(navChild, pathname);
            return (
              <DropdownMenuItem key={navChild.to} asChild
                className={cn('rounded-md px-3 py-2 text-[13px]', active && 'bg-primary font-semibold text-white data-[highlighted]:bg-primary data-[highlighted]:text-white')}>
                <Link to={navChild.to} aria-current={active ? 'page' : undefined}>{navChild.label}</Link>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
