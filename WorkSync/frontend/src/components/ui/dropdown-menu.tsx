import type { ComponentPropsWithoutRef } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({ className, align = 'end', ...props }: ComponentPropsWithoutRef<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        align={align}
        sideOffset={6}
        className={cn('z-[90] min-w-[190px] rounded-lg border border-border bg-popover py-1.5 text-popover-foreground shadow-pop data-[state=open]:animate-in data-[state=open]:fade-in-0', className)}
        {...props}
      />
    </Menu.Portal>
  );
}

const itemVariants = cva('flex cursor-pointer items-center gap-2.5 px-4 py-2 text-xs outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40', {
  variants: { tone: { default: 'data-[highlighted]:bg-accent data-[highlighted]:text-primary', danger: 'text-destructive data-[highlighted]:bg-danger-soft' } },
  defaultVariants: { tone: 'default' },
});

export function DropdownMenuItem({ className, tone, ...props }: ComponentPropsWithoutRef<typeof Menu.Item> & VariantProps<typeof itemVariants>) {
  return <Menu.Item className={cn(itemVariants({ tone }), className)} {...props} />;
}

export const DropdownMenuSeparator = () => <Menu.Separator className="my-1 h-px bg-border" />;
