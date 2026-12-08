import { Suspense } from 'react';
import { Outlet, useMatches } from 'react-router';
import { usePermission, type PermissionReq } from '@/hooks/auth/usePermission';
import { useUserPreferences } from '@/hooks/store/useUserPreferences';
import { NoAccess } from '@/components/common/can';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { SubmoduleMenu } from './SubmoduleMenu';
import { PageLoader } from '@/components/common/PageLoader';

/** Every `handle.permission` on the matched routes must be granted, or the page shows "no access". */
function usePageAllowed() {
  const { can } = usePermission();
  return useMatches()
    .map((uiMatch) => (uiMatch.handle as { permission?: PermissionReq } | undefined)?.permission)
    .every((permissionReq) => !permissionReq || can(permissionReq));
}

/** Signed-in shell: sidebar + header; pages render in the Outlet. */
export default function AppLayout() {
  const allowed = usePageAllowed();
  useUserPreferences();
  return (
    <div className="min-h-dvh bg-background">
      <Sidebar />
      <Header />
      <main className="min-w-0 p-4 pt-[99px] sm:p-6 sm:pt-[99px] lg:ml-[208px]">
        <SubmoduleMenu />
        <Suspense fallback={<PageLoader inline />}>
          {allowed ? <Outlet /> : <NoAccess />}
        </Suspense>
      </main>
    </div>
  );
}
