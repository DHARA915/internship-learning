import { useMemo } from 'react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { TabbedCard } from '@/components/common/TabbedCard';
import { REQUEST_TABS, type RequestTab } from '../constants/requests.tabs';
import { ShiftRequestsTab } from '../components/ShiftRequestsTab';
import { WorkTypeRequestsTab } from '../components/WorkTypeRequestsTab';
import { DocumentRequestsTab } from '../components/DocumentRequestsTab';

/** Employee → Requests (Horilla): Shift Requests, Shift Allocations, Work Type Requests and Document Requests (each with its view permission). */
export default function RequestsPage() {
  useDocumentTitle('Requests');
  const { can } = usePermission();
  const tabs = useMemo(() => REQUEST_TABS.filter((tab) => can(tab.permission)), [can]);
  // Requests made, answered or decided by other users show up without a page reload.
  useLiveRefresh(LIVE_TOPICS.shiftRequests, queryKeys.shiftRequests.all, can(PERMISSIONS.shiftRequest.view));
  useLiveRefresh(LIVE_TOPICS.workTypeRequests, queryKeys.workTypeRequests.all, can(PERMISSIONS.workTypeRequest.view));
  useLiveRefresh(LIVE_TOPICS.documentRequests, queryKeys.documentRequests.all, can(PERMISSIONS.documentRequest.view));

  return (
    <TabbedCard<RequestTab> title="Requests" tabs={tabs} label="Requests">
      {(tab) => {
        const config = REQUEST_TABS.find((currentTab) => currentTab.value === tab)!;
        if (tab === 'shift-request') return <ShiftRequestsTab key={tab} tab={config} kind="requests" />;
        if (tab === 'shift-inbox') return <ShiftRequestsTab key={tab} tab={config} kind="allocations" />;
        if (tab === 'work-type') return <WorkTypeRequestsTab key={tab} tab={config} />;
        return <DocumentRequestsTab key={tab} tab={config} />;
      }}
    </TabbedCard>
  );
}
