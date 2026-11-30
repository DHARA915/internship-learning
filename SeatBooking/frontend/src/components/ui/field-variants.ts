import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Shared look for every text-like control (input, textarea, select trigger).
 * Colours come from the tokens in index.css: line-strong, card, tertiary, brand, danger.
 *
 *   variant: outline (default) | filled | ghost
 *   size:    sm | default | lg
 *   invalid: true -> red border + red focus ring
 */
export const fieldControlVariants = cva(
  [
    'flex w-full min-w-0 rounded-lg border text-foreground outline-none transition-[color,background-color,border-color,box-shadow]',
    'placeholder:text-muted-foreground',
    'focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/15',
    'disabled:cursor-not-allowed disabled:opacity-60',
  ],
  {
    variants: {
      variant: {
        outline: 'border-line-strong bg-card hover:border-muted-foreground/40',
        filled: 'border-transparent bg-tertiary hover:bg-muted focus-visible:bg-card',
        ghost: 'border-transparent bg-transparent hover:bg-tertiary focus-visible:bg-card',
      },
      size: {
        sm: 'h-9 px-3 text-sm',
        default: 'h-10 px-3 text-sm',
        lg: 'h-12 px-4 text-base',
      },
      invalid: {
        true: 'border-danger bg-card hover:border-danger focus-visible:border-danger focus-visible:ring-danger/15',
        false: '',
      },
    },
    defaultVariants: { variant: 'outline', size: 'default', invalid: false },
  },
);

export type FieldControlVariants = VariantProps<typeof fieldControlVariants>;
export type FieldVariant = NonNullable<FieldControlVariants['variant']>;
export type FieldSize = NonNullable<FieldControlVariants['size']>;
