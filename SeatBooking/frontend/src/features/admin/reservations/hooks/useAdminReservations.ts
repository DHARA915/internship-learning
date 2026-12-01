import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { adminReservationsApi, type ReservationFilter } from '../api/adminReservations.api';

export const adminReservationKeys = {
  all: ['bookings', 'admin'] as const,
  list: (filter: ReservationFilter) => ['bookings', 'admin', filter] as const,
};

/**
 * Every booking for the admin. Under the ['bookings'] key, so it refreshes whenever bookings change
 * (a user books or cancels in this browser, an event is cancelled). Also polls every 30 s while open.
 */
export const useAdminReservations = (filter: ReservationFilter) =>
  useQuery({
    queryKey: adminReservationKeys.list(filter),
    queryFn: () => adminReservationsApi.list(filter),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
