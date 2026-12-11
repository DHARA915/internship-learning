import { useEffect, type ReactNode } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ControlledField } from '@/components/common/form-field';

/** Ask for a typed reason together with the confirmation (reject, cancel with a reason ...). Left out = a plain "Are you sure?". */
export interface ActionReason { label: string; required?: boolean; maxLength?: number }

export interface ActionDialogProps {
  open: boolean;
  /** Heading above the message. With a reason it is the window's title (default "Please confirm"). */
  title?: string;
  /** The question: what is done, to what, and what follows ("Are you sure you want to delete X? This cannot be undone."). */
  message: ReactNode;
  confirmLabel?: string;
  /** `danger` makes the action button red (reject, delete); the plain prompt keeps Horilla's green OK either way. */
  tone?: 'primary' | 'danger';
  busy?: boolean;
  reason?: ActionReason;
  /** Receives the trimmed reason when `reason` is asked for. */
  onConfirm: (reason: string) => void;
  onOpenChange: (open: boolean) => void;
}

const BUTTON = 'inline-flex h-9 min-w-[60px] items-center justify-center rounded-md px-4 text-sm font-medium text-white transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60';

/**
 * THE dialog for every action that needs a decision: delete, cancel, approve, reject, discard. One window, one component, whatever the action needs:
 *  - no `reason`: Horilla's confirmation (a "?" in a grey ring, the question, green OK and red Cancel), above any other dialog (z-80);
 *  - with `reason`: the question and the required / optional reason field together, Cancel and the action button; the button is the confirmation.
 * Never open one dialog from inside another dialog component to ask "are you sure": pass the field to this one.
 */
export function ActionDialog(props: ActionDialogProps) {
  return props.reason ? <ReasonPrompt {...props} reason={props.reason} /> : <ConfirmPrompt {...props} />;
}

function ConfirmPrompt({ open, title, message, confirmLabel = 'OK', busy, onConfirm, onOpenChange }: ActionDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(currentOpen) => !busy && onOpenChange(currentOpen)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[80] bg-backdrop data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-[80] w-[380px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded-md bg-card px-6 pt-5 pb-5 text-center text-foreground shadow-pop data-[state=open]:animate-in data-[state=open]:zoom-in-95">
          <div aria-hidden className="mx-auto grid size-12 place-items-center rounded-full border-2 border-border text-3xl leading-none font-light text-muted-foreground">?</div>
          {title
            ? <AlertDialog.Title className="mt-3 text-base font-semibold">{title}</AlertDialog.Title>
            : <AlertDialog.Title className="sr-only">Please confirm</AlertDialog.Title>}
          <AlertDialog.Description className={cn('text-sm text-text-soft', title ? 'mt-1.5' : 'mt-3')}>{message}</AlertDialog.Description>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="bare" type="button" className={cn(BUTTON, 'bg-success hover:brightness-90 focus-visible:ring-success')} disabled={busy} onClick={() => onConfirm('')}>
              {busy ? 'Please wait…' : confirmLabel}
            </Button>
            <AlertDialog.Cancel className={cn(BUTTON, 'bg-destructive hover:brightness-90 focus-visible:ring-destructive')} disabled={busy}>Cancel</AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

function ReasonPrompt({ open, title = 'Please confirm', message, confirmLabel = 'OK', tone = 'primary', busy, reason, onConfirm, onOpenChange }: ActionDialogProps & { reason: ActionReason }) {
  const schema = z.object({ reason: reason.required === false ? z.string().trim() : z.string().trim().min(1, 'Reason is required') });
  const { control, handleSubmit, reset } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { reason: '' } });
  useEffect(() => { if (open) reset({ reason: '' }); }, [open, reset]);
  const submit = handleSubmit((values) => onConfirm(values.reason));
  return (
    <Dialog open={open} onOpenChange={(currentOpen) => !busy && onOpenChange(currentOpen)}>
      {open && (
        <DialogContent size="sm" title={title}
          footer={(
            <>
              <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button variant={tone === 'danger' ? 'destructive' : 'primary'} disabled={busy} onClick={() => void submit()}>{confirmLabel}</Button>
            </>
          )}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <p className="mb-3 text-sm text-text-soft">{message}</p>
            <ControlledField control={control} name="reason" type="textarea" id="action-reason" label={reason.label} required={reason.required !== false} rows={3} maxLength={reason.maxLength ?? 500} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
