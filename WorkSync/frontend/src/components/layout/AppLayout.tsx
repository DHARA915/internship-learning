import { Suspense } from 'react';
import { Outlet } from 'react-router';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { PageLoader } from '@/components/common/PageLoader';

/** Signed-in shell: sidebar + header; pages render in the Outlet. */
export default function AppLayout() {
  return (
    <div className="min-h-dvh bg-background">
      <Sidebar />
      <Header />
      <main className="min-w-0 p-4 pt-[99px] sm:p-6 sm:pt-[99px] lg:ml-[208px]">
        <Suspense fallback={<PageLoader inline />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
