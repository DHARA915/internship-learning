import { SEAT_CATEGORIES, type SeatCategory } from '../models/seatMap.model.js';
import dashboardRepository, { type Range } from '../repositories/dashboard.repository.js';

const money = (v: string | number) => Math.round(Number(v) * 100) / 100;

/** % change vs the previous period; null when there is nothing to compare with. */
const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 1000) / 10 : null);

/** Everything the admin dashboard shows, in one response (queries run in parallel). */
export const dashboardService = {
  async get(range: Range) {
    const [summary, byDay, byCategory, byVenue, upcoming, events, recent] = await Promise.all([
      dashboardRepository.summary(range),
      dashboardRepository.revenueByDay(range),
      dashboardRepository.seatsByCategory(range),
      dashboardRepository.revenueByVenue(range),
      dashboardRepository.upcomingEvents(),
      dashboardRepository.eventCounts(),
      dashboardRepository.recentBookings(),
    ]);

    const revenue = money(summary.revenue);
    const category = new Map(byCategory.map((c) => [c.category, c]));

    return {
      range: { days: range.days, tz: range.tz },
      kpis: {
        revenue,
        revenueChange: change(revenue, money(summary.prev_revenue)),
        bookings: summary.bookings,
        bookingsChange: change(summary.bookings, summary.prev_bookings),
        seatsSold: summary.seats,
        cancelled: summary.cancelled,
        cancelledByEvent: summary.cancelled_by_event,
        averageOrder: summary.bookings ? money(revenue / summary.bookings) : 0,
        upcomingEvents: events.upcoming,
        draftEvents: events.drafts,
        // how full the upcoming events are, all together
        occupancy: events.total_seats ? Math.round((events.booked_seats / events.total_seats) * 1000) / 10 : 0,
        upcomingSeats: events.total_seats,
        upcomingBooked: events.booked_seats,
      },
      revenueByDay: byDay.map((d) => ({ date: d.day, revenue: money(d.revenue), bookings: d.bookings, seats: d.seats })),
      // always all four categories, in a fixed order (colour follows the category, never its rank)
      seatsByCategory: SEAT_CATEGORIES.map((c: SeatCategory) => ({
        category: c,
        seats: category.get(c)?.seats ?? 0,
        revenue: money(category.get(c)?.revenue ?? 0),
      })),
      revenueByVenue: byVenue.map((v) => ({ venueId: v.venue_id, name: v.name, city: v.city, revenue: money(v.revenue), seats: v.seats })),
      upcomingEvents: upcoming.map((e) => ({
        id: e.id,
        title: e.title,
        startsAt: e.starts_at,
        venue: `${e.venue_name}, ${e.venue_city}`,
        hall: e.seat_map_name,
        totalSeats: e.total_seats,
        bookedSeats: e.booked_seats,
        occupancy: e.total_seats ? Math.round((e.booked_seats / e.total_seats) * 1000) / 10 : 0,
        revenue: money(e.revenue),
      })),
      recentBookings: recent.map((r) => ({
        id: r.id,
        code: r.code,
        status: r.status,
        seatCount: r.seat_count,
        totalAmount: money(r.total_amount),
        createdAt: r.created_at,
        customer: r.user_name,
        event: r.event_title,
      })),
    };
  },
};

export type Dashboard = Awaited<ReturnType<typeof dashboardService.get>>;
export default dashboardService;
