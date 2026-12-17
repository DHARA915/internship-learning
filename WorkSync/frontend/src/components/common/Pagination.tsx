import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { PAGE_SIZES } from '@/constants/app';
import { FormField } from '@/components/common/form-field';
import { Button } from '@/components/ui/button';

interface PaginationProps { page: number; perPage: number; total: number; onPage: (page: number) => void; onPerPage: (count: number) => void }

/** "Show [20] entries · Page 1 of 2 « ‹ › »" */
export function Pagination({ page, perPage, total, onPage, onPerPage }: PaginationProps) {
  const last = Math.max(1, Math.ceil(total / perPage));
  const btn = (label: string, currentPage: number, disabled: boolean, icon: ReactNode) => (
    <Button variant="bare" type="button" aria-label={label} disabled={disabled} onClick={() => onPage(currentPage)}
      className="grid size-8 place-items-center rounded-md border border-primary-line bg-secondary transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-40">
      {icon}
    </Button>
  );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-3 pb-1 text-xs text-text-soft">
      <label className="flex items-center gap-2">
        Show
        <FormField type="select" compact name="rows-per-page" className="w-20" aria-label="Rows per page" value={String(perPage)}
          onChange={(value) => value && onPerPage(Number(value))} options={PAGE_SIZES.map((siz) => ({ value: String(siz), label: String(siz) }))} />
        entries
      </label>
      <div className="flex items-center gap-1.5">
        <span className="mr-2">Page {Math.min(page, last)} of {last}</span>
        {btn('First page', 1, page <= 1, <ChevronsLeft className="size-4" />)}
        {btn('Previous page', page - 1, page <= 1, <ChevronLeft className="size-4" />)}
        {btn('Next page', page + 1, page >= last, <ChevronRight className="size-4" />)}
        {btn('Last page', last, page >= last, <ChevronsRight className="size-4" />)}
      </div>
    </div>
  );
}
