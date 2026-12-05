import { Construction } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import type { PolicyTabConfig } from '../constants/policiesDiscipline.tabs';

/** A tab that is not built yet: Horilla's grey title bar and description, then a short note. Replaced tab by tab. */
export function TabPlaceholder({ tab }: { tab: PolicyTabConfig }) {
  return (
    <section aria-label={tab.title} className="overflow-hidden rounded-md border border-border">
      <div className="bg-muted px-3 py-3 sm:px-4">
        <h2 className="text-[15px] font-semibold">{tab.title}</h2>
      </div>
      <div className="p-2 sm:px-2.5">
        <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">{tab.description}</p>
        <EmptyState icon={Construction} title={`${tab.label} is coming next.`} />
      </div>
    </section>
  );
}
