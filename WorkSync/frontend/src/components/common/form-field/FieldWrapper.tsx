import type { ReactNode } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Info } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Label } from '@/components/ui/label';
import type { FieldLook } from './fields/Types';
import { errorLook, fieldLookVariants, labelLook } from './fieldVariants';


interface FieldWrapperProps {
  /** id of the control the label points at. */
  id: string;
  label?: ReactNode;
  required?: boolean;
  error?: string;
  helperText?: string;
  help?: string;
  /** false: the control still shows as invalid but the message is rendered elsewhere. */
  showError?: boolean;
  look?: FieldLook;
  className?: string;
  children: ReactNode;
}

/** Label (+ required star, help icon) above the control, error / helper text below. Shared by every field. */
export function FieldWrapper({ id, label, required, error, helperText, help, showError = true, look = 'form', className, children }: FieldWrapperProps) {
  const star = required && <span className={cn('text-primary', look !== 'detail' && 'ml-0.5')}>*</span>;
  // Hover shows what the field means, in a portal so no dialog edge cuts it. The icon is not a tab stop: Tab goes from field to field and never opens another field's help. A click must not send the person into the input (the icon sits inside the label), so it is swallowed.
  const helpIcon = help && (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <span role="img" aria-label={help} onClick={(event) => { event.preventDefault(); event.stopPropagation(); }}
            className="ml-1 inline-flex cursor-help align-[-2px] text-muted-foreground outline-none hover:text-foreground">
            <Info className="size-3.5" />
          </span>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content side="top" align="center" sideOffset={6} collisionPadding={12}
            className="z-[200] max-w-xs rounded-md border border-border bg-popover px-2.5 py-2 text-left text-xs font-normal normal-case leading-snug text-foreground shadow-pop">
            {help}
            <Tooltip.Arrow className="fill-popover" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
  return (
    <div className={cn(fieldLookVariants({ look }), className)}>
      {label && (look === 'auth'
        ? <Label htmlFor={id} variant="auth">{label}{star}</Label>
        : <label htmlFor={id} className={labelLook({ look })}>{label}{star}{helpIcon}</label>)}
      {children}
      {error && showError
        ? <p id={`${id}-error`} role="alert" className={errorLook({ look })}>{error}</p>
        : !error && helperText && <p className={cn(errorLook({ look }), 'text-muted-foreground')}>{helperText}</p>}
    </div>
  );
}
