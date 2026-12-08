import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

export interface CardTab<T extends string> { value: T; label: string }

interface Props<T extends string> {
  /** Tabs the user may see, in order (the caller leaves out tabs the user lacks permission for). */
  tabs: readonly CardTab<T>[];
  /** Accessible name of the tab list ("Configuration lists"). */
  label: string;
  /** Page heading above the card (Horilla "Policies & Discipline"); none on Configuration. */
  title?: string;
  /** The open tab's content; it is re-mounted on every tab change, so search, selection and dialogs start clean. */
  children: (tab: T) => ReactNode;
}

/**
 * Horilla tabbed settings page: a white card with box tabs and the open tab's panel below.
 * The open tab is kept in the URL (?tab=…), so reload and the browser's back button keep it.
 */
export function TabbedCard<T extends string>({ tabs, label, title, children }: Props<T>) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab = tabs.find((currentTab) => currentTab.value === asked)?.value ?? tabs[0]?.value;
  if (!tab) return null;

  return (
    <>
      {title && <h1 className="mb-3 text-lg font-semibold">{title}</h1>}
      <div className="rounded-xl bg-card p-3 shadow-card">
        <Tabs value={tab} onValueChange={(value) => setParams({ tab: value }, { replace: true })}>
          <TabsList look="box" className="mb-3" aria-label={label}>
            {tabs.map((currentTab) => <TabsTrigger key={currentTab.value} look="box" value={currentTab.value}>{currentTab.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        <div key={tab}>{children(tab)}</div>
      </div>
    </>
  );
}
