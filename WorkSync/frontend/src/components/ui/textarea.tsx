import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const textareaVariants = cva(
  'min-h-[50px] w-full resize-y rounded-md border bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: { state: { default: 'border-input focus:border-primary-hover', invalid: 'border-destructive focus:border-destructive' } },
    defaultVariants: { state: 'default' },
  },
);

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, VariantProps<typeof textareaVariants> {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, state, ...props }, ref) => (
  <textarea ref={ref} aria-invalid={state === 'invalid' || undefined} className={cn(textareaVariants({ state }), className)} {...props} />
));
Textarea.displayName = 'Textarea';
