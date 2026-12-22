import { ChartCard, chartColor, HorizontalBarChart, ListCard, SeriesChart } from '@/components/common/dashboard';
import { formatDateTime } from '@/utils/date';
import type { MainDashboard } from '../../types/mainDashboard.types';
import { byMonth } from '../../utils/dashboardFormat';
import { ListRow } from '../ListRow';
import { Panel, PanelRow, Section } from '../Section';

type Recruitment = NonNullable<MainDashboard['recruitment']>;
/** In the order a candidate goes through them, so the bars read as a funnel. */
const STAGES: Record<Recruitment['funnel'][number]['stage_type'], string> = { initial: 'Initial', test: 'Test', interview: 'Interview', offer: 'Offer', hired: 'Hired', cancelled: 'Cancelled' };

/** The hiring pipeline, applications over the year and the next interviews. HR only. */
export function RecruitmentSection({ recruitment }: { recruitment: Recruitment }) {
  const funnel = (Object.keys(STAGES) as (keyof typeof STAGES)[]).map((stage) => ({ name: STAGES[stage], value: recruitment.funnel.find((entry) => entry.stage_type === stage)?.count ?? 0 })).filter((stage) => stage.value > 0);
  return (
    <Section title="Recruitment" to="/recruitment/dashboard">
      <PanelRow>
        <Panel>
          <ChartCard title="Hiring Pipeline" subtitle="Candidates by current stage">
            <HorizontalBarChart data={funnel} labelWidth={80} color={chartColor(4)} emptyText="No candidates in the pipeline" />
          </ChartCard>
        </Panel>
        <Panel>
          <ChartCard title="Applications by Month" subtitle={`Candidates applied · ${recruitment.year.year}`}>
            <SeriesChart data={byMonth(recruitment.year.applications_by_month, { count: 0 })} xKey="month" type="line" series={[{ key: 'count', label: 'Applications', color: chartColor(4) }]} emptyText="No applications this year" />
          </ChartCard>
        </Panel>
        <Panel>
          <ListCard title="Upcoming Interviews" subtitle="Soonest first" count={recruitment.interviews_upcoming} to="/recruitment/interviews" isEmpty={!recruitment.upcoming_interviews.length} empty="No interview is scheduled">
            {recruitment.upcoming_interviews.map((interview) => <ListRow key={interview.id} title={interview.candidate_name} detail={interview.recruitment_title} right={formatDateTime(interview.scheduled_at)} />)}
          </ListCard>
        </Panel>
      </PanelRow>
    </Section>
  );
}
