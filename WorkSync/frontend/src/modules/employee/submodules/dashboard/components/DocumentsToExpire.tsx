import { ListCard } from '@/components/common/dashboard';
import { formatDate } from '@/utils/date';
import type { EmployeeDashboard } from '../types/dashboard.types';
import { PersonRow } from './PersonRow';

/** Documents to Expire (60 days): who, which document and when; the pill turns red inside a week. */
export function DocumentsToExpire({ data, personal }: { data: EmployeeDashboard['expiring_documents']; personal: boolean }) {
  return (
    <ListCard title="Documents to Expire" subtitle="Documents expire in 60 days" to="/employee/requests?tab=document" isEmpty={!data.rows.length} empty="No documents expiring soon">
      {data.rows.map((d) => (
        <PersonRow key={d.id} name={personal ? d.title : d.employee_name} photo={personal ? null : d.photo_url} detail={personal ? `Expires ${formatDate(d.expiry_date)}` : `${d.title} · ${formatDate(d.expiry_date)}`}
          pill={d.days_left === 0 ? 'Today' : `${d.days_left}d`} pillTone={d.days_left <= 7 ? 'red' : 'amber'} />
      ))}
    </ListCard>
  );
}
