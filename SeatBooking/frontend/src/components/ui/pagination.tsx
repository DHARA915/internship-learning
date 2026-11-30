import * as React from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Pagination = ({ className, ...props }: React.ComponentProps<'nav'>) => (
  <nav role="navigation" aria-label="pagination" className={cn('mx-auto flex w-full justify-center', className)} {...props} />
);
export const PaginationContent = ({ className, ...props }: React.ComponentProps<'ul'>) => (
  <ul className={cn('flex flex-row items-center gap-1', className)} {...props} />
);
export const PaginationItem = (props: React.ComponentProps<'li'>) => <li {...props} />;

type LinkProps = React.ComponentProps<'a'> & { isActive?: boolean; size?: 'icon' | 'default' };
export const PaginationLink = ({ className, isActive, size = 'default', ...props }: LinkProps) => (
  <a
    aria-current={isActive ? 'page' : undefined}
    className={cn('inline-flex items-center justify-center gap-1 rounded-lg text-sm font-medium', size === 'icon' ? 'size-8' : 'h-8 px-3', className)}
    {...props}
  />
);
export const PaginationPrevious = ({ className, ...props }: React.ComponentProps<'a'>) => (
  <PaginationLink aria-label="Previous page" className={cn('border border-line hover:bg-tertiary', className)} {...props}>
    <ChevronLeft className="size-4" /><span className="hidden tablet:inline">Previous</span>
  </PaginationLink>
);
export const PaginationNext = ({ className, ...props }: React.ComponentProps<'a'>) => (
  <PaginationLink aria-label="Next page" className={cn('border border-line hover:bg-tertiary', className)} {...props}>
    <span className="hidden tablet:inline">Next</span><ChevronRight className="size-4" />
  </PaginationLink>
);
export const PaginationEllipsis = ({ className, ...props }: React.ComponentProps<'span'>) => (
  <span aria-hidden className={cn('flex items-center justify-center', className)} {...props}><MoreHorizontal className="size-4" /></span>
);
