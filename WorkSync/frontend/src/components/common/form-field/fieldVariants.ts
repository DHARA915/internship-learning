import { cva } from 'class-variance-authority';

export const fieldLookVariants = cva('', {
  variants: { look: { form: 'min-w-0', detail: 'min-w-0', auth: 'flex flex-col gap-1', filter: 'min-w-0' } },
  defaultVariants: { look: 'form' },
});
export const labelLook = cva('', {
  variants: {
    look: {
      form: 'mb-1.5 block text-xs font-medium',
      detail: 'mb-1.5 flex items-center gap-1 text-[13px] font-medium text-text-body',
      auth: '',
      /** The filter drawer's small upper-case label. */
      filter: 'mb-1.5 block text-[10.5px] font-bold tracking-wide text-text-label uppercase',
    },
  },
});
export const errorLook = cva('text-xs text-destructive', { variants: { look: { form: 'mt-1', detail: 'mt-1', auth: '', filter: 'mt-1' } } });
