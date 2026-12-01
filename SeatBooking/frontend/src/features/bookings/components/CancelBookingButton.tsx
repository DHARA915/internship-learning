import { useState } from 'react';
import { Ban } from 'lucide-react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useCancelBooking } from '../hooks/useBookings';
import type { Booking } from '../types';

/** "Cancel booking" + confirmation. The seats become available again for everyone. */
export function CancelBookingButton({ booking, size = 'default' }: { booking: Booking; size?: ButtonProps['size'] }) {
  const [open, setOpen] = useState(false);
  const cancel = useCancelBooking();

  const run = async () => {
    try {
      await cancel.mutateAsync(booking.id);
      toast.success(`Booking ${booking.code} cancelled`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not cancel the booking');
      return false; // keep the dialog open, the message explains why
    }
  };

  return (
    <>
      <Button variant="outline" size={size} onClick={() => setOpen(true)} disabled={cancel.isPending}>
        <Ban />Cancel booking
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        icon={Ban}
        variant="danger"
        title="Cancel this booking?"
        confirmLabel="Cancel booking"
        description={
          <>Seats <span className="font-medium text-foreground">{booking.seats.map((s) => s.label).join(', ')}</span> for{' '}
            <span className="font-medium text-foreground">{booking.event.title}</span> will be released for others. This cannot be undone.</>
        }
        onConfirm={run}
      />
    </>
  );
}
