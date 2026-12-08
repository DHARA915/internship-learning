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
          {joined.rows.map((row) => <PersonRow key={row.id} name={row.name} photo={row.photo_url} detail={[row.job_position, row.department].filter(Boolean).join(' · ')} pill={formatDate(row.date_joining)} />)}
        </ListCard>
      )}
      <DocumentsToExpire data={data.expiring_documents} personal={data.view === 'personal'} />
    </div>
  );
}
