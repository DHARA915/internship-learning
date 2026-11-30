import { useEffect } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/features/auth/AuthContext';
import { seatsApi } from '../api/seats.api';
import type { EventSeat, SeatAvailability, SeatUpdate } from '../types';

export const seatKeys = { event: (eventId: string) => ['seats', eventId] as const };

/** Applies one live update to the cached seat map (no refetch needed). */
export function applySeatUpdate(qc: QueryClient, myId: string | undefined, u: SeatUpdate) {
  qc.setQueryData<SeatAvailability>(seatKeys.event(u.eventId), (data) => {
    if (!data) return data;
    const seats = data.seats.map((s): EventSeat => {
      if (s.id !== u.seatId) return s;
      if (u.status === 'held') return { ...s, status: 'held', heldByMe: !!myId && u.userId === myId, holdExpiresAt: u.holdExpiresAt };
      if (u.status === 'confirmed') return { ...s, status: 'booked', heldByMe: false, holdExpiresAt: undefined };
      return { ...s, status: 'available', heldByMe: false, holdExpiresAt: undefined }; // available / expired / cancelled
    });
    const mine = seats.filter((s) => s.heldByMe);
    return { ...data, seats, myHold: mine.length ? { seatIds: mine.map((s) => s.id), expiresAt: mine[0]!.holdExpiresAt ?? data.myHold?.expiresAt ?? Date.now() } : null };
  });
}

/**
 * Seat map of an event, kept live: joins the event's Socket.IO room and applies every
 * 'seat:update'. Reloads when the event itself changes or the connection comes back.
 */
export function useEventSeats(eventId: string) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const query = useQuery({ queryKey: seatKeys.event(eventId), queryFn: () => seatsApi.availability(eventId), retry: false });

  useEffect(() => {
    const socket = getSocket();
    const join = () => socket.emit('event:join', { eventId });
    const onUpdate = (u: SeatUpdate) => { if (u.eventId === eventId) applySeatUpdate(qc, user?.id, u); };
    const onChanged = (e: { eventId: string }) => { if (e.eventId === eventId) void qc.invalidateQueries({ queryKey: seatKeys.event(eventId) }); };
    // after a reconnect we may have missed updates: rejoin and reload
    const onReconnect = () => { join(); void qc.invalidateQueries({ queryKey: seatKeys.event(eventId) }); };

    join();
    socket.on('seat:update', onUpdate);
    socket.on('event:changed', onChanged);
    socket.io.on('reconnect', onReconnect);
    return () => {
      socket.emit('event:leave', { eventId });
      socket.off('seat:update', onUpdate);
      socket.off('event:changed', onChanged);
      socket.io.off('reconnect', onReconnect);
    };
  }, [eventId, qc, user?.id]);

  return query;
}
