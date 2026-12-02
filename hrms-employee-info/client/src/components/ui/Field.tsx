import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/** Shared look for text inputs, selects and textareas. */
export const controlVariants = cva(
  'w-full border bg-surface-field text-ink-strong transition-colors focus:outline-none focus:border-primary ' +
    'disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      /** form = employee form (Horilla .oh-input), filter = filter drawer inputs */
      look: {
        form: 'rounded-md border-line-field px-3 text-xs',
        filter: 'rounded-lg border-line-filter px-3 text-[12.5px]',
      },
      state: {
        default: '',
        invalid: '!border-danger focus:!border-danger',
      },
      size: { sm: 'h-8', md: 'h-9', lg: 'h-[38px]', auto: 'py-2' },
    },
    defaultVariants: { look: 'form', state: 'default', size: 'md' },
  },
);

type ControlVariants = VariantProps<typeof controlVariants>;

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>, ControlVariants {}
export const Input = forwardRef<HTMLInputElement, InputProps>(({ className, look, state, size, ...p }, ref) => (
  <input ref={ref} className={cn(controlVariants({ look, state, size }), className)} aria-invalid={state === 'invalid' || undefined} {...p} />
));
Input.displayName = 'Input';

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'>, ControlVariants {}
export const Select = forwardRef<HTMLSelectElement, SelectProps>(({ className, look, state, size, ...p }, ref) => (
  <select ref={ref} className={cn(controlVariants({ look, state, size }), 'pl-2.5 pr-2', className)}
    aria-invalid={state === 'invalid' || undefined} {...p} />
));
Select.displayName = 'Select';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, Omit<ControlVariants, 'size'> {}
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, look, state, ...p }, ref) => (
  <textarea ref={ref} className={cn(controlVariants({ look, state, size: 'auto' }), 'min-h-[50px] resize-y', className)}
    aria-invalid={state === 'invalid' || undefined} {...p} />
));
Textarea.displayName = 'Textarea';

export const FieldError = ({ children }: { children?: ReactNode }) =>
  (children ? <div className="mt-1 text-xs text-danger">{children}</div> : null);

export const Checkbox = ({ label, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode }) => (
  <label className={cn('flex cursor-pointer items-center gap-2 py-1 text-xs text-ink', className)}>
    <input type="checkbox" {...p} />
    {label && <span>{label}</span>}
  </label>
);

/** Field label: form = 12px medium (employee form), filter = 10.5px bold uppercase (filter drawer). */
const labelVariants = cva('block', {
  variants: {
    look: {
      form: 'mb-1.5 text-xs font-medium text-ink',
      filter: 'mb-1.5 text-[10.5px] font-bold uppercase tracking-wide text-ink-label',
      inline: 'text-xs font-medium text-ink sm:pt-2 sm:text-right',
    },
  },
  defaultVariants: { look: 'form' },
});

/** Label + control. `layout` switches between stacked (Horilla default) and side-by-side. */
const rowVariants = cva('min-w-0', {
  variants: {
    layout: {
      stacked: '',
      horizontal: 'grid grid-cols-1 items-start gap-1 sm:grid-cols-[120px_1fr] sm:gap-3',
    },
  },
  defaultVariants: { layout: 'stacked' },
});

interface FormRowProps extends VariantProps<typeof rowVariants> {
  label: ReactNode; htmlFor?: string; required?: boolean; error?: string; children: ReactNode;
  className?: string; look?: 'form' | 'filter';
}
export const FormRow = ({ label, htmlFor, required, error, children, layout, className, look = 'form' }: FormRowProps) => (
  <div className={cn(rowVariants({ layout }), className)}>
    <label htmlFor={htmlFor} className={labelVariants({ look: layout === 'horizontal' ? 'inline' : look })}>
      {label}{required && <span className="ml-0.5 text-primary">*</span>}
    </label>
    <div className="min-w-0">
      {children}
      <FieldError>{error}</FieldError>
    </div>
  </div>
);
