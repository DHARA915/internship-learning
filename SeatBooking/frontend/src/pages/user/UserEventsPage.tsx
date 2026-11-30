import { PageHeader } from '@/components/common/PageHeader';

export default function UserEventsPage() {
  return (
    <>
      <PageHeader title="Upcoming events" description="Pick an event and choose your seats." />
      <p className="rounded-2xl bg-card p-8 text-muted-foreground shadow-sm">Event cards arrive with the events API.</p>
    </>
  );
}
