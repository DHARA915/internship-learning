import type { SeatCategory } from '@/features/admin/seat-maps/types';

export type RangeDays = 7 | 30 | 90;

/** GET /api/admin/dashboard (backend services/dashboard.service.ts) */
export interface Dashboard {
  range: { days: RangeDays; tz: string };
  kpis: {
    revenue: number;
    /** % vs the previous period of the same length; null when there was nothing before */
    revenueChange: number | null;
    bookings: number;
    bookingsChange: number | null;
    seatsSold: number;
    cancelled: number;
    cancelledByEvent: number;
    averageOrder: number;
    upcomingEvents: number;
    draftEvents: number;
    /** % of seats booked across all upcoming events */
    occupancy: number;
    upcomingSeats: number;
    upcomingBooked: number;
  };
  revenueByDay: { date: string; revenue: number; bookings: number; seats: number }[];
  /** always all four categories, in a fixed order */
  seatsByCategory: { category: SeatCategory; seats: number; revenue: number }[];
  revenueByVenue: { venueId: string; name: string; city: string; revenue: number; seats: number }[];
  upcomingEvents: {
    id: string; title: string; startsAt: string; venue: string; hall: string;
    totalSeats: number; bookedSeats: number; occupancy: number; revenue: number;
  }[];
  recentBookings: {
    id: string; code: string; status: 'confirmed' | 'cancelled'; seatCount: number; totalAmount: number;
    createdAt: string; customer: string; event: string;
  }[];
}
