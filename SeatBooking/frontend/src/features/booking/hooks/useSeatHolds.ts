import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthContext';
import { seatsApi } from '../api/seats.api';
import { applySeatUpdate, seatKeys } from './useEventSeats';

/**
 * Select / unselect a seat. The screen updates at once from the response (the same change also
 * arrives over Socket.IO, which is harmless). On a conflict (someone was faster) we reload.
 */
export function useSeatHolds(eventId: string) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const reload = () => qc.invalidateQueries({ queryKey: seatKeys.event(eventId) });

  const hold = useMutation({
    mutationFn: (seatId: string) => seatsApi.hold(eventId, seatId),
    onSuccess: (h) => applySeatUpdate(qc, user?.id, { eventId, seatId: h.seatId, status: 'held', userId: user?.id, holdExpiresAt: h.expiresAt }),
    onError: (e) => { toast.error(e instanceof Error ? e.message : 'Could not select this seat'); void reload(); },
  });

  const release = useMutation({
    mutationFn: (seatId: string) => seatsApi.release(eventId, seatId),
    onSuccess: (_v, seatId) => applySeatUpdate(qc, user?.id, { eventId, seatId, status: 'available' }),
    onError: (e) => { toast.error(e instanceof Error ? e.message : 'Could not release this seat'); void reload(); },
  });

  return { hold, release };
}
