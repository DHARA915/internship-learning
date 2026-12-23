import type { ComponentPropsWithoutRef } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const Tabs = TabsPrimitive.Root;

const listVariants = cva('flex flex-wrap', {
  variants: { look: { pill: 'gap-x-2 gap-y-2.5', sub: 'gap-2', box: 'gap-1' } },
  defaultVariants: { look: 'pill' },
});

/** On a phone (below `md`) boxes and inner tabs share the width of their row, so a list that wraps has straight edges. */
const PHONE_FILL = 'max-md:grow max-md:justify-center';

const triggerVariants = cva('inline-flex items-center gap-2 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:pointer-events-none disabled:opacity-50', {
  variants: {
    look: {
      /** Horilla profile tabs: outlined pills, solid brand when active. */
      pill: 'rounded-full border border-border bg-card px-4 py-1.5 text-[13px] text-foreground hover:border-primary-line hover:bg-accent hover:text-primary data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-white',
      /** Inner tabs with a count bubble: light box, soft brand when active. */
      sub: `rounded-md border border-border bg-card px-2.5 py-1.5 text-[13px] text-foreground hover:bg-accent data-[state=active]:border-primary-line data-[state=active]:bg-accent data-[state=active]:text-primary ${PHONE_FILL}`,
      /** Horilla settings tabs (Employee → Configuration): square boxes, soft brand when active. */
      box: `rounded-sm border border-border bg-card px-2 py-2 text-sm text-foreground hover:text-primary data-[state=active]:bg-accent data-[state=active]:text-primary ${PHONE_FILL}`,
    },
  },
  defaultVariants: { look: 'pill' },
});

export function TabsList({ className, look, ...rest }: ComponentPropsWithoutRef<typeof TabsPrimitive.List> & VariantProps<typeof listVariants>) {
  return <TabsPrimitive.List className={cn(listVariants({ look }), className)} {...rest} />;
}

export function TabsTrigger({ className, look, ...rest }: ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & VariantProps<typeof triggerVariants>) {
  return <TabsPrimitive.Trigger className={cn(triggerVariants({ look }), className)} {...rest} />;
}

export function TabsContent({ className, ...rest }: ComponentPropsWithoutRef<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn('outline-none', className)} {...rest} />;
}

/** Red count bubble used on sub tabs ("0 Work Type Request"). */
export const TabCount = ({ value }: { value: number }) => (
  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold leading-none text-white">{value}</span>
);
