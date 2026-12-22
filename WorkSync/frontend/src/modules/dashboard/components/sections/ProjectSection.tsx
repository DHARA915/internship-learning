import { ChartCard, chartColor, DonutChart, ListCard, SeriesChart } from '@/components/common/dashboard';
import { formatDate } from '@/utils/date';
import type { MainDashboard } from '../../types/mainDashboard.types';
import { byMonth } from '../../utils/dashboardFormat';
import { ListRow } from '../ListRow';
import { Panel, PanelRow, Section } from '../Section';

type Project = NonNullable<MainDashboard['project']>;
const TASK_LABEL: Record<Project['task_status'][number]['status'], string> = { todo: 'To Do', in_progress: 'In Progress', review: 'Review', done: 'Done' };

/** Tasks by status, hours logged over the year, and what is due or already late. */
export function ProjectSection({ project }: { project: Project }) {
  const scope = project.view === 'all' ? 'Every project' : project.view === 'team' ? 'Projects you manage' : 'Your own work';
  return (
    <Section title="Projects" to="/project/dashboard">
      <PanelRow>
        <Panel>
          <ChartCard title="Tasks by Status" subtitle={scope}>
            <DonutChart data={project.task_status.map((entry) => ({ name: TASK_LABEL[entry.status], value: entry.count }))} totalLabel="Tasks" legendLimit={4} emptyText="No tasks yet" />
          </ChartCard>
        </Panel>
        <Panel wide>
          <ChartCard title="Hours Logged by Month" subtitle={`${scope} · ${project.year.year}`}>
            <SeriesChart data={byMonth(project.year.hours_by_month, { hours: 0 })} xKey="month" series={[{ key: 'hours', label: 'Hours', color: chartColor(8) }]} emptyText="No hours logged this year" />
          </ChartCard>
        </Panel>
      </PanelRow>
      <PanelRow>
        <Panel>
          <ListCard title="Upcoming Milestones" subtitle="Soonest first" to="/project/milestones" isEmpty={!project.upcoming_milestones.length} empty="No milestone is due soon">
            {project.upcoming_milestones.map((milestone) => <ListRow key={milestone.id} title={milestone.title} detail={milestone.project_title} right={formatDate(milestone.due_date)} />)}
          </ListCard>
        </Panel>
        <Panel>
          <ListCard title="Overdue Tasks" subtitle="Longest overdue first" count={project.overdue_tasks} to="/project/tasks" isEmpty={!project.overdue_task_list.length} empty="Nothing is overdue">
            {project.overdue_task_list.map((task) => <ListRow key={task.id} title={task.title} detail={task.project_title} right={<span className="text-destructive">{formatDate(task.due_date)}</span>} />)}
          </ListCard>
        </Panel>
      </PanelRow>
    </Section>
  );
}
