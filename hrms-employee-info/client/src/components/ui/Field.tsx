import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/** Shared look for text inputs, selects and textareas. */
export const controlVariants = cva(
  'w-full rounded border bg-surface px-2 text-ink placeholder:text-ink-faint transition-shadow ' +
    'focus:outline-none focus:ring-2 disabled:bg-surface-muted disabled:text-ink-muted',
  {
    variants: {
      state: {
        default: 'border-line-strong focus:border-primary focus:ring-primary/15',
        invalid: 'border-danger focus:border-danger focus:ring-danger/15',
      },
      size: { sm: 'h-7', md: 'h-8', auto: 'py-1.5' },
    },
    defaultVariants: { state: 'default', size: 'md' },
  },
);

type ControlVariants = VariantProps<typeof controlVariants>;

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>, ControlVariants {}
export const Input = forwardRef<HTMLInputElement, InputProps>(({ className, state, size, ...p }, ref) => (
  <input ref={ref} className={cn(controlVariants({ state, size }), className)} aria-invalid={state === 'invalid' || undefined} {...p} />
));
Input.displayName = 'Input';

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'>, ControlVariants {}
export const Select = forwardRef<HTMLSelectElement, SelectProps>(({ className, state, size, ...p }, ref) => (
  <select ref={ref} className={cn(controlVariants({ state, size }), 'px-1.5', className)} aria-invalid={state === 'invalid' || undefined} {...p} />
));
Select.displayName = 'Select';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, Omit<ControlVariants, 'size'> {}
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, state, ...p }, ref) => (
  <textarea ref={ref} className={cn(controlVariants({ state, size: 'auto' }), 'min-h-8 resize-y', className)}
    aria-invalid={state === 'invalid' || undefined} {...p} />
));
Textarea.displayName = 'Textarea';

export const FieldError = ({ children }: { children?: ReactNode }) =>
  (children ? <div className="mt-0.5 text-xs text-danger">{children}</div> : null);

export const Checkbox = ({ label, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode }) => (
  <label className={cn('flex cursor-pointer items-center gap-2 py-1', className)}>
    <input type="checkbox" className="m-0" {...p} />
    {label && <span>{label}</span>}
  </label>
);

/** Label + control row used by forms. `layout` switches between side-by-side and stacked. */
const rowVariants = cva('grid items-start', {
  variants: {
    layout: {
      horizontal: 'grid-cols-1 gap-1 sm:grid-cols-[170px_1fr] sm:gap-3',
      compact: 'grid-cols-1 gap-1 sm:grid-cols-[120px_1fr] sm:gap-3',
      stacked: 'grid-cols-1 gap-1',
    },
  },
  defaultVariants: { layout: 'horizontal' },
});

interface FormRowProps extends VariantProps<typeof rowVariants> {
  label: ReactNode; htmlFor?: string; required?: boolean; error?: string; children: ReactNode; className?: string;
}
export const FormRow = ({ label, htmlFor, required, error, children, layout, className }: FormRowProps) => (
  <div className={cn(rowVariants({ layout }), className)}>
    <label htmlFor={htmlFor} className={cn('text-ink-soft', layout !== 'stacked' && 'sm:pt-1.5 sm:text-right')}>
      {label}{required && <span className="ml-0.5 text-danger">*</span>}
    </label>
    <div className="min-w-0">
      {children}
      <FieldError>{error}</FieldError>
    </div>
  </div>
);
