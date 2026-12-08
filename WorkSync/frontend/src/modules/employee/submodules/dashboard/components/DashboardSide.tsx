import { ListCard } from '@/components/common/dashboard';
import { formatDate } from '@/utils/date';
import type { EmployeeDashboard } from '../types/dashboard.types';
import { DocumentsToExpire } from './DocumentsToExpire';
import { PersonRow } from './PersonRow';

/** The right column: new joiners and documents about to expire. */
export function DashboardSide({ data }: { data: EmployeeDashboard }) {
  const joined = data.new_employees;
  return (
    <div className="flex flex-col gap-5">
      {joined && (
        <ListCard title="New Employees" subtitle="Joined in the last 30 days" count={joined.total} to="/employee/employee-view" isEmpty={!joined.rows.length} empty="No new joiners">
          {joined.rows.map((p) => <PersonRow key={p.id} name={p.name} photo={p.photo_url} detail={[p.job_position, p.department].filter(Boolean).join(' · ')} pill={formatDate(p.date_joining)} />)}
        </ListCard>
      )}
      <DocumentsToExpire data={data.expiring_documents} personal={data.view === 'personal'} />
    </div>
  );
}
