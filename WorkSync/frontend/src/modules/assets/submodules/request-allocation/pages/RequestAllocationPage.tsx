import { useState } from 'react';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AssetRequestsTab } from '../components/AssetRequestsTab';
import { MyAssetsTab } from '../components/MyAssetsTab';
import { ReturnRequestsTab } from '../components/ReturnRequestsTab';

type View = 'mine' | 'requests' | 'returns';
const TAB_LABEL: Record<View, string> = { mine: 'My Assets', requests: 'Asset Requests', returns: 'Return Requests' };

/**
 * Assets → Request and Allocation. Each tab shows only to people who hold its permission: My Assets (every employee), Asset Requests and Return Requests
 * (HR executive views, HR manager and Admin decide). One screen, three lists, all following the same live Assets updates.
 */
export default function RequestAllocationPage() {
  const { can, employeeId } = usePermission();
  const views: View[] = [
    ...(can(P.myAsset.view) && employeeId !== null ? ['mine' as const] : []),
    ...(can(P.assetRequest.view) ? ['requests' as const] : []),
    ...(can(P.returnRequest.view) ? ['returns' as const] : []),
  ];
  const [chosen, setChosen] = useState<View>('mine');
  const view: View = views.includes(chosen) ? chosen : (views[0] ?? 'mine');
  if (!views.length) return null;

  const tabs = views.length > 1 && (
    <Tabs value={view} onValueChange={(next) => setChosen(next as View)} className="mb-3">
      <TabsList look="sub" aria-label="Request and Allocation view">
        {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  );
  return view === 'mine' ? <MyAssetsTab tabs={tabs} /> : view === 'requests' ? <AssetRequestsTab tabs={tabs} /> : <ReturnRequestsTab tabs={tabs} />;
}
