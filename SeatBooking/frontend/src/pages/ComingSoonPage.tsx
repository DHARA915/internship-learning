import { Construction } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';

export default function ComingSoonPage({ title = 'Coming soon' }: { title?: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-card py-20 text-muted-foreground shadow-sm">
        <Construction className="size-8" /><p>This screen is built in a later step.</p>
      </div>
    </>
  );
}
