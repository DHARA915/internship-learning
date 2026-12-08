import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface Props<View extends string> {
  label: string;
  views: View[];
  value: View;
  labels: Record<View, string>;
  onChange: (view: View) => void;
}

/** My Requests / Received Requests / Team Requests sub tabs (shown only when there is more than one list). */
export function RequestViewTabs<View extends string>({ label, views, value, labels, onChange }: Props<View>) {
  if (!views.length) return null;
  return (
    <Tabs value={value} onValueChange={(currentValue) => onChange(currentValue as View)} className="mx-1 mt-1 mb-2">
      <TabsList look="sub" aria-label={`${label} view`}>
        {views.map((view) => <TabsTrigger key={view} value={view} look="sub">{labels[view]}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  );
}
