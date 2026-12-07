import { useMemo } from 'react';
import { Construction } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { endpoints } from '@/services/http/endpoints';
import { TabbedCard } from '@/components/common/TabbedCard';
import { EmptyState } from '@/components/common/EmptyState';
import { REQUEST_TABS, type RequestTab } from '../constants/requests.tabs';
import { ShiftRequestsTab } from '../components/ShiftRequestsTab';
import { WorkTypeRequestsTab } from '../components/WorkTypeRequestsTab';

/** Employee → Requests (Horilla): Shift Requests, Shift Allocations, Work Type Requests and Document Requests (each with its view permission). */
export default function RequestsPage() {
  useDocumentTitle('Requests');
  const { can } = usePermission();
  const tabs = useMemo(() => REQUEST_TABS.filter((t) => can(t.permission)), [can]);
  // Requests made, answered or decided by other users show up without a page reload.
  useLiveRefresh(endpoints.shiftRequests.events, queryKeys.shiftRequests.all, can(PERMISSIONS.shiftRequest.view));
  useLiveRefresh(endpoints.workTypeRequests.events, queryKeys.workTypeRequests.all, can(PERMISSIONS.workTypeRequest.view));

  return (
    <TabbedCard<RequestTab> title="Requests" tabs={tabs} label="Requests">
      {(tab) => {
        const config = REQUEST_TABS.find((t) => t.value === tab)!;
        if (tab === 'shift-request') return <ShiftRequestsTab key={tab} tab={config} kind="requests" />;
        if (tab === 'shift-inbox') return <ShiftRequestsTab key={tab} tab={config} kind="allocations" />;
        if (tab === 'work-type') return <WorkTypeRequestsTab key={tab} tab={config} />;
        return (
          <section aria-label={config.title} className="rounded-md border border-border p-3">
            <h2 className="text-[15px] font-semibold">{config.title}</h2>
            <EmptyState icon={Construction} title={`${config.label} is coming next.`} />
          </section>
        );
      }}
    </TabbedCard>
  );
}
