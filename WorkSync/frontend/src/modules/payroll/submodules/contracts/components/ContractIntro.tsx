import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { STATUS_STYLE } from '../constants/contract.status';
import type { ContractDetail } from '../types/contract.types';

export type ContractTab = 'terms' | 'components';

/** Under the heading of a contract's details window: status, pay and structure at a glance, then the Terms / Components tabs. */
export function ContractIntro({ data, tab, onTab, componentCount }: { data: ContractDetail; tab: ContractTab; onTab: (tab: ContractTab) => void; componentCount: number | null }) {
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-border bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
        <Badge tone={STATUS_STYLE[data.contract_status].tone} size="xs" className="font-bold tracking-wide uppercase">{STATUS_STYLE[data.contract_status].label}</Badge>
        {data.annual_basic !== null && <span>Annual basic <strong className="text-sm text-foreground">{data.annual_basic.toFixed(2)}</strong></span>}
        <span>{data.wage_type === 'hourly' ? 'Wage' : 'Monthly basic'} <strong className="text-sm text-foreground">{data.wage.toFixed(2)}</strong> {data.wage_type === 'hourly' ? 'per hour' : 'per month'}</span>
        <span>Structure <span className="text-foreground">{data.salary_structure ?? 'None'}</span></span>
      </div>
      <div role="tablist" className="mt-4 flex gap-6 border-b border-border text-sm">
        {(['terms', 'components'] as const).map((value) => (
          <Button variant="bare" key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => onTab(value)}
            className={cn('-mb-px border-b-2 px-1 pb-2 font-medium', tab === value ? 'border-primary text-primary' : 'border-transparent text-text-soft hover:text-foreground')}>
            {value === 'terms' ? 'Terms' : <>Components {componentCount !== null && <Badge size="dot" className="ml-1">{componentCount}</Badge>}</>}
          </Button>
        ))}
      </div>
    </>
  );
}
