import { ListCard } from '@/components/common/dashboard';
import { formatDate } from '@/utils/date';
import type { EmployeeDashboard } from '../types/dashboard.types';
import { PersonRow } from './PersonRow';

/** Documents to Expire (60 days): who, which document and when; the pill turns red inside a week. */
export function DocumentsToExpire({ data, personal }: { data: EmployeeDashboard['expiring_documents']; personal: boolean }) {
  return (
    <ListCard title="Documents to Expire" subtitle="Documents expire in 60 days" to="/employee/requests?tab=document" isEmpty={!data.rows.length} empty="No documents expiring soon">
      {data.rows.map((row) => (
        <PersonRow key={row.id} name={personal ? row.title : row.employee_name} photo={personal ? null : row.photo_url} detail={personal ? `Expires ${formatDate(row.expiry_date)}` : `${row.title} · ${formatDate(row.expiry_date)}`}
          pill={row.days_left === 0 ? 'Today' : `${row.days_left}d`} pillTone={row.days_left <= 7 ? 'danger' : 'warning'} />
      ))}
    </ListCard>
  );
}
