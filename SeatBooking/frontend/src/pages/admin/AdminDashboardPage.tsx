import { CalendarCheck, IndianRupee, Armchair, Users } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';

export default function AdminDashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Overview of events and bookings." />
      <div className="grid gap-4 tablet:grid-cols-2 wide:grid-cols-4">
        <StatCard label="Total revenue" value="₹0" hint="From all confirmed bookings" icon={IndianRupee} />
        <StatCard label="Reservations" value="0" hint="Bookings made so far" icon={Users} />
        <StatCard label="Active events" value="0" hint="Live on the site" icon={CalendarCheck} />
        <StatCard label="Capacity filled" value="0%" hint="Across live events" icon={Armchair} />
      </div>
    </>
  );
}
