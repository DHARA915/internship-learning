import { useState } from 'react';
import { Inbox, Plus, Search } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabCount } from '@/components/ui/tabs';
import { EmptyState } from '@/components/common/EmptyState';

/** Layout of a tab whose module is not built yet: shown with Horilla's structure and no records. */
export interface StaticTabConfig {
  /** Inner tabs with a count bubble (e.g. "0 Work Type Request"). */
  subTabs?: string[];
  /** Grey title bar with Search + Create (disabled until the module exists). */
  toolbar?: boolean;
  /** Table headings (an empty table is drawn). */
  columns?: string[];
  empty?: string;
  hint?: string;
}

const PENDING = 'Available once this module is built';

function Panel({ title, cfg }: { title?: string; cfg: StaticTabConfig }) {
  return (
    <div className="space-y-3">
      {cfg.toolbar && title && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted px-3 py-2">
          <h3 className="text-[14px] font-semibold">{title}</h3>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-52 items-center gap-2 rounded-md border border-input bg-card px-2.5 text-muted-foreground opacity-70" title={PENDING}>
              <Search className="size-3.5" /><span className="text-xs">Search</span>
            </span>
            <button type="button" disabled title={PENDING} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-white opacity-60">
              <Plus className="size-3.5" /> Create
            </button>
          </div>
        </div>
      )}
      {cfg.columns ? (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="bg-muted"><tr>{cfg.columns.map((column) => <th key={column} scope="col" className="border-b border-border px-3 py-2.5 font-semibold">{column}</th>)}</tr></thead>
            <tbody><tr><td colSpan={cfg.columns.length}><EmptyState icon={Inbox} title={cfg.empty ?? 'No records available at the moment'}>{cfg.hint && <p className="text-xs text-muted-foreground">{cfg.hint}</p>}</EmptyState></td></tr></tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={Inbox} title={cfg.empty ?? 'No records available at the moment'}>{cfg.hint && <p className="text-xs text-muted-foreground">{cfg.hint}</p>}</EmptyState>
      )}
    </div>
  );
}

export function StaticTab({ cfg }: { cfg: StaticTabConfig }) {
  const [sub, setSub] = useState(cfg.subTabs?.[0] ?? '');
  if (!cfg.subTabs) return <Panel cfg={cfg} />;
  return (
    <Tabs value={sub} onValueChange={setSub} className="space-y-4">
      <TabsList look="sub" aria-label="Sections">
        {cfg.subTabs.map((subTab) => <TabsTrigger key={subTab} value={subTab} look="sub"><TabCount value={0} />{subTab}</TabsTrigger>)}
      </TabsList>
      {cfg.subTabs.map((subTab) => <TabsContent key={subTab} value={subTab}><Panel title={subTab} cfg={cfg} /></TabsContent>)}
    </Tabs>
  );
}
