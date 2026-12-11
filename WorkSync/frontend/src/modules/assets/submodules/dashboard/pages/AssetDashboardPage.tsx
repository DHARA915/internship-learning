import { useMemo, useState } from 'react';
import { Archive, Boxes, ClipboardList, FileClock, Undo2, Users } from 'lucide-react';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useAssetDashboard } from '@/hooks/queries/assets/useAssetDashboard';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChartCard, chartColor, DashboardHeader, DonutChart, ListCard, SeriesChart, StatCard } from '@/components/common/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDate } from '@/utils/date';
import { HeldList, ReturnedList } from '../components/AssetRows';

type View = 'own' | 'team';
const TAB_LABEL: Record<View, string> = { own: 'My Assets', team: 'Team Assets' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * /assets/dashboard: my own assets and requests; for managers the assets held by their team, for HR everyone's, with the stock, what waits for a decision and the
 * year's hand-overs by month. Employees see only their own; the Super Admin only the company's.
 */
export default function AssetDashboardPage() {
  useLiveRefresh(LIVE_TOPICS.assets, queryKeys.assets.all);
  useDocumentTitle('Assets Dashboard');
  const { scopeOf, employeeId } = usePermission();
  const mayTeam = ![null, 'own'].includes(scopeOf(P.assetDashboard.view));
  const views: View[] = [...(employeeId !== null ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : [])];
  const [chosen, setChosen] = useState<View>(views[0] ?? 'own');
  const view: View = views.includes(chosen) ? chosen : (views[0] ?? 'own');
  const { data, isPending, isError, error, refetch } = useAssetDashboard(view);

  const byMonth = useMemo(() => MONTHS.map((month, index) => ({ month, count: data?.year.by_month.find((entry) => entry.month === index + 1)?.count ?? 0 })), [data]);
  const byCategory = useMemo(() => (data?.by_category ?? []).map((entry) => ({ name: entry.name, value: entry.count })), [data]);

  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isPending || !data) return <div className="h-64 animate-pulse rounded-xl bg-muted" aria-busy="true" />;
  const team = data.view === 'team';

  return (
    <div>
      <DashboardHeader title="Assets Dashboard" subtitle={`Today ${formatDate(data.today)}`} />
      {views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosen(tabValue as View)} className="mb-4">
          <TabsList look="sub" aria-label="Dashboard view">{views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}</TabsList>
        </Tabs>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {team ? (
          <>
            <StatCard label="Assets Held" value={data.holding.units} icon={Boxes} tone="blue" hint={`By ${data.holding.people} of ${data.headcount} people`} />
            {data.stock && <StatCard label="Available in Stock" value={data.stock.available} icon={Archive} tone="green" hint={`Of ${data.stock.total} items · ${data.stock.damaged} damaged, ${data.stock.lost} lost`} to="/assets/asset-list" />}
            {data.waiting_requests !== null && <StatCard label="Requests Waiting" value={data.waiting_requests} icon={FileClock} tone="purple" hint="Asset requests to decide" to="/assets/request-allocation" />}
            {data.pending_returns !== null && <StatCard label="Returns Waiting" value={data.pending_returns} icon={Undo2} tone="amber" hint="Returned assets to check" to="/assets/request-allocation" />}
            {data.waiting_requests === null && <StatCard label="People With Assets" value={data.holding.people} icon={Users} tone="purple" hint="In your team" />}
          </>
        ) : (
          <>
            <StatCard label="Assets With Me" value={data.holding.units} icon={Boxes} tone="blue" hint="Given to you, not yet returned" to="/assets/request-allocation" />
            <StatCard label="Requests Waiting" value={data.requests.requested} icon={FileClock} tone="amber" hint="Not yet decided by HR" to="/assets/request-allocation" />
            <StatCard label="Requests Confirmed" value={data.requests.approved} icon={ClipboardList} tone="green" hint={`${data.requests.rejected} rejected`} />
            <StatCard label="Returns Waiting" value={data.pending_returns ?? 0} icon={Undo2} tone="purple" hint="Returned, HR has not checked yet" />
          </>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard title={team ? 'Hand-overs by month' : 'Assets given to me by month'} subtitle={`Units given · ${data.year.year}`}>
            <SeriesChart data={byMonth} xKey="month" type="bar" series={[{ key: 'count', label: 'Assets', color: chartColor(3) }]} emptyText="No asset given this year" />
          </ChartCard>
        </div>
        <ChartCard title="Held by category" subtitle="Units held right now">
          <DonutChart data={byCategory} totalLabel="Assets" emptyText="No asset is held right now" />
        </ChartCard>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ListCard title={team ? 'Held by the Team' : 'Assets With Me'} subtitle="Newest first" count={data.holding.units} to={team ? '/assets/asset-history' : '/assets/request-allocation'} isEmpty={data.held.length === 0} empty="No asset is held right now">
          <HeldList items={data.held} showName={team} />
        </ListCard>
        <ListCard title="Recent Returns" subtitle="Accepted by HR" isEmpty={data.recent_returns.length === 0} empty="No asset has been returned yet">
          <ReturnedList items={data.recent_returns} showName={team} />
        </ListCard>
      </div>
    </div>
  );
}
