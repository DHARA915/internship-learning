import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { seatKeys } from '@/features/booking/hooks/useEventSeats';
import { bookingsApi } from '../api/bookings.api';
import type { Booking } from '../types';

export const bookingKeys = {
  all: ['bookings'] as const,
  detail: (id: string) => ['bookings', id] as const,
};

export const useMyBookings = () => useQuery({ queryKey: bookingKeys.all, queryFn: bookingsApi.list });

export const useBooking = (id: string) => useQuery({ queryKey: bookingKeys.detail(id), queryFn: () => bookingsApi.get(id), retry: false });

/** After a booking changes: my bookings, the event's seat map and the event lists (seats left) are stale. */
function refresh(qc: ReturnType<typeof useQueryClient>, booking: Booking) {
  qc.setQueryData(bookingKeys.detail(booking.id), booking);
  void qc.invalidateQueries({ queryKey: bookingKeys.all, exact: true });
  void qc.invalidateQueries({ queryKey: seatKeys.event(booking.event.id) });
  void qc.invalidateQueries({ queryKey: ['events'] });
}

/** Errors are shown by the caller (it also reloads the seat map then). */
export function useCreateBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, seatIds }: { eventId: string; seatIds: string[] }) => bookingsApi.create(eventId, seatIds),
    onSuccess: (booking) => refresh(qc, booking),
  });
}

export function useCancelBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => bookingsApi.cancel(id),
    onSuccess: (booking) => refresh(qc, booking),
  });
}
