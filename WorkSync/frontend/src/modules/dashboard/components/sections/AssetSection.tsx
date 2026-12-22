import { ChartCard, chartColor, DonutChart, HorizontalBarChart, ListCard, SeriesChart } from '@/components/common/dashboard';
import { formatDate } from '@/utils/date';
import type { MainDashboard } from '../../types/mainDashboard.types';
import { assetStock } from '../../utils/dashboardData';
import { byMonth } from '../../utils/dashboardFormat';
import { ListRow } from '../ListRow';
import { Panel, PanelRow, Section } from '../Section';

/** The company's assets by category and state (HR), or what the team holds by category with the units themselves. An employee's own are in Today & Coming Up. */
export function AssetSection({ assets, categories }: { assets: NonNullable<MainDashboard['assets']>; categories: MainDashboard['asset_categories'] }) {
  return (
    <Section title="Assets" to="/assets/dashboard">
      <PanelRow>
        {categories ? (
          <Panel>
            <ChartCard title="Assets by Category" subtitle="Every unit the company owns">
              <HorizontalBarChart data={categories.map((category) => ({ name: category.name, value: category.count }))} labelWidth={130} color={chartColor(5)} emptyText="No assets yet" />
            </ChartCard>
          </Panel>
        ) : (
          <Panel>
            <ChartCard title="Team Assets by Category" subtitle="Units held right now">
              <DonutChart data={assets.by_category.map((entry) => ({ name: entry.name, value: entry.count }))} totalLabel="Assets" legendLimit={4} emptyText="No asset is held right now" />
            </ChartCard>
          </Panel>
        )}
        {assets.stock ? (
          <>
            <Panel>
              <ChartCard title="Asset Status" subtitle="What every unit is doing now">
                <DonutChart data={assetStock(assets.stock)} totalLabel="Units" legendLimit={4} emptyText="No assets yet" />
              </ChartCard>
            </Panel>
            <Panel>
              <ChartCard title="Assets Given Out by Month" subtitle={`Units handed over · ${assets.year.year}`}>
                <SeriesChart data={byMonth(assets.year.by_month, { count: 0 })} xKey="month" type="line" series={[{ key: 'count', label: 'Units', color: chartColor(5) }]} emptyText="No asset given this year" />
              </ChartCard>
            </Panel>
          </>
        ) : (
          <Panel wide>
            <ListCard title="Held by the Team" subtitle="Newest first" count={assets.holding.units} isEmpty={!assets.held.length} empty="No asset is held right now">
              {assets.held.map((item) => <ListRow key={`${item.badge_id}-${item.serial_no}`} title={item.employee_name} detail={`${item.asset_name} · ${item.serial_no}`} right={formatDate(item.assigned_at)} />)}
            </ListCard>
          </Panel>
        )}
      </PanelRow>
    </Section>
  );
}
