import { useMemo } from 'react';
import { FileText } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { CustomizeDashboard, DashboardHeader, StatCard, applyLayout, type DashboardLayout } from '@/components/common/dashboard';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { usePreference } from '@/hooks/queries/auth/usePreference';
import { useEmployeeDashboard } from '@/hooks/queries/employee/useEmployeeDashboard';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import type { DashboardView } from '../types/dashboard.types';
import { CARD_STYLE, SCOPE_NOTE, TITLE, WIDE, WIDGETS } from '../constants/dashboard.widgets';
import { DashboardChart } from '../components/DashboardChart';
import { DashboardSide } from '../components/DashboardSide';
import { MyRotations } from '../components/MyRotations';
import { MyWeek } from '../components/MyWeek';

/**
 * Employee → Dashboard (Horilla). One page, three dashboards chosen by the server from the dashboard permission's scope:
 * company (HR), team (reporting managers) and personal (employees). Cards link to the matching request list; Customize
 * shows, hides and reorders the widgets and is saved per user.
 */
export default function EmployeeDashboardPage() {
  useDocumentTitle('Dashboard');
  const { can } = usePermission();
  const { data, isLoading, error, refetch } = useEmployeeDashboard();
  // A request decided or a shift changed by someone else updates the numbers without a reload.
  useLiveRefresh(LIVE_TOPICS.shiftRequests, queryKeys.employeeDashboard.all, can(PERMISSIONS.shiftRequest.view));
  useLiveRefresh(LIVE_TOPICS.workTypeRequests, queryKeys.employeeDashboard.all, can(PERMISSIONS.workTypeRequest.view));
  useLiveRefresh(LIVE_TOPICS.documentRequests, queryKeys.employeeDashboard.all, can(PERMISSIONS.documentRequest.view));

  const view = data?.view ?? 'company';
  const [layouts, saveLayouts] = usePreference<Partial<Record<DashboardView, DashboardLayout>>>(PREFERENCE_KEYS.employeeDashboardLayout);
  const layout = layouts?.[view];
  const widgets = WIDGETS[view];
  const { visible } = useMemo(() => applyLayout(widgets, layout), [widgets, layout]);
  // The wide charts take a whole row, but only when they start one: after an odd number of cards they sit in the open cell, so the order set in Customize is the order shown (no gaps, no cards jumping ahead).
  const fullRow = useMemo(() => {
    const set = new Set<string>();
    let col = 0;
    for (const w of visible) {
      const wide = WIDE.has(w.key);
      if (wide && col === 0) { set.add(w.key); continue; }
      col = (col + 1) % 2;
    }
    return set;
  }, [visible]);

  if (error) return <EmptyState title={error.message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isLoading || !data) return <p className="p-6 text-sm text-text-soft">Loading…</p>;

  const today = new Date(`${data.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const body = (key: string) => {
    if (key === 'my_week') return <MyWeek week={data.me?.week ?? []} today={data.date} />;
    if (key === 'my_rotations') return <MyRotations shift={data.me?.shift_rotation ?? null} workType={data.me?.work_type_rotation ?? null} />;
    return data.charts ? <DashboardChart widgetKey={key} charts={data.charts} /> : null;
  };

  return (
    <div>
      <DashboardHeader title={TITLE[view]} subtitle={[today, SCOPE_NOTE[view]].filter(Boolean).join(' · ')}
        action={<CustomizeDashboard widgets={widgets} layout={layout} onChange={(next) => saveLayouts((all) => ({ ...all, [view]: next }))} />} />
      {!!data.cards.length && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.cards.map((c) => <StatCard key={c.key} label={c.label} value={c.value} hint={c.hint} to={c.to} icon={CARD_STYLE[c.key]?.icon ?? FileText} tone={CARD_STYLE[c.key]?.tone} />)}
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5 self-start lg:grid-cols-2">
          {visible.map((w) => <div key={w.key} className={cn('min-w-0', fullRow.has(w.key) && 'lg:col-span-2')}>{body(w.key)}</div>)}
          {!visible.length && <p className="text-sm text-text-soft">All widgets are hidden. Use Customize to show them again.</p>}
        </div>
        <DashboardSide data={data} />
      </div>
    </div>
  );
}
