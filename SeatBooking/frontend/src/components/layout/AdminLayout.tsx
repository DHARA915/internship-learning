import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from './Logo';
import { NAVIGATION } from './navigation';
import { SidebarNav } from './SidebarNav';
import { UserMenu } from './UserMenu';

export function AdminLayout() {
  const [open, setOpen] = useState(false);
  const sidebar = (
    <div className="flex h-full flex-col gap-8 p-4">
      <div className="flex items-center justify-between px-2 pt-2">
        <Logo />
        <Button variant="ghost" size="icon-sm" className="desktop:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X /></Button>
      </div>
      <SidebarNav items={NAVIGATION.admin} onNavigate={() => setOpen(false)} />
    </div>
  );

  return (
    <div className="min-h-screen desktop:grid desktop:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-line bg-card desktop:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 desktop:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64 bg-card shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-card/90 px-4 backdrop-blur tablet:px-6">
          <Button variant="ghost" size="icon" className="desktop:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></Button>
          <span className="hidden text-sm font-medium text-muted-foreground desktop:block">Admin console</span>
          <UserMenu />
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 tablet:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
