import { lazy, Suspense } from 'react';
import { usePermission } from '@/hooks/auth/usePermission';

// The Assets module's own pieces, loaded when the tab is opened (the module also reads from Employee, so it is not imported up front).
const MyAssetsTab = lazy(() => import('@/modules/assets/submodules/request-allocation/components/MyAssetsTab').then((module) => ({ default: module.MyAssetsTab })));
const AssetHistoryPage = lazy(() => import('@/modules/assets/submodules/asset-history/pages/AssetHistoryPage'));

/**
 * Employee profile → Assets: on your own profile, the same "My Assets" as the Assets menu's own page (ask for one, see what you were
 * given, return it). On someone else's profile (HR executive / HR manager only — see `tabNeeds` in EmployeeProfilePage, a reporting
 * manager never gets this tab) their Asset History instead: every unit they have held, read-only, "manage in the Asset module" view.
 */
export function AssetsTab({ employeeId }: { employeeId: number }) {
  const { isSelf } = usePermission();
  return (
    <Suspense fallback={<p className="text-sm text-text-soft">Loading…</p>}>
      {isSelf(employeeId) ? <MyAssetsTab tabs={null} embedded /> : <AssetHistoryPage employeeId={employeeId} />}
    </Suspense>
  );
}
