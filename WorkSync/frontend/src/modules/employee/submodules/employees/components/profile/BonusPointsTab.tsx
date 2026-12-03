import { History } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';

/** Bonus Points (static until the module exists): balance card + empty points history. */
export function BonusPointsTab() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[260px_1fr]">
      <section aria-label="Bonus Points" className="space-y-3">
        <h2 className="text-[15px] font-semibold">Bonus Points</h2>
        <div className="flex flex-col items-center gap-2 rounded-lg bg-accent px-4 py-6 text-center">
          <span className="text-3xl font-bold text-primary">0</span>
          <span className="text-[13px]">Balance point(s) to redeem</span>
          <button type="button" disabled title="Available once this module is built" className="mt-2 h-9 w-full rounded-md bg-primary text-xs font-medium text-white opacity-60">Redeem</button>
        </div>
      </section>
      <section aria-label="Points History" className="overflow-hidden rounded-lg border border-border">
        <h2 className="bg-muted px-4 py-3 text-[14px] font-semibold">Points History</h2>
        <EmptyState icon={History} title="No points history yet" />
      </section>
    </div>
  );
}
