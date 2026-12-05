import { Construction } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import type { PolicyTabConfig } from '../constants/policiesDiscipline.tabs';
import { TabPanel } from './TabPanel';

/** A tab that is not built yet: Horilla's grey title bar and description, then a short note. Replaced tab by tab. */
export function TabPlaceholder({ tab }: { tab: PolicyTabConfig }) {
  return (
    <TabPanel title={tab.title} description={tab.description}>
      <EmptyState icon={Construction} title={`${tab.label} is coming next.`} />
    </TabPanel>
  );
}
