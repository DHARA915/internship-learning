# SeatBook: real-time event / movie seat booking

React + Vite + Tailwind v4 + shadcn-style UI + TanStack Query/Table | Node + Express 5 + **TypeScript** | PostgreSQL | Redis | BullMQ | Socket.IO

Built **module by module**. Done so far:

| Module | Who | What |
|---|---|---|
| Auth | everyone | register, login, me, logout (JWT) |
| Venues | admin | cinemas / theatres / halls |
| Seat maps | admin | seat layouts of a venue: grid, aisles, walkways, seat categories, auto seat labels |
| Events | admin + everyone | shows in a hall with date, time and a price per seat category; draft → published → cancelled; public listing |
| Seat selection | users | live seat map, 5-minute seat holds (Redis SET NX), automatic release (BullMQ), Socket.IO updates, countdown |
| Booking | users | confirm held seats (transaction + row locks), ticket page with booking code, My bookings, cancel |
| Reservations | admin | every booking with customer, event, seats and total; status and event filters, search, totals |

| Dashboard | admin | revenue, tickets, bookings, occupancy; revenue per day, tickets by category, seats filled per event, revenue by venue (7 / 30 / 90 days) |

**Postman** (`docs/`, import into Postman and use *Run collection*): `seatbook-auth`, `seatbook-venues`, `seatbook-seat-maps`,
`seatbook-events` and `seatbook-booking` (seat map, holds, booking, my bookings, admin reservations, cancelling).
Each collection logs in with the seeded accounts and creates its own test data.

## Run locally WITHOUT Docker (Windows)

You need **Node.js 22+** and **PostgreSQL**. Redis is **optional**: leave `REDIS_URL` empty and the backend keeps rate limits in memory.

### 1. Install PostgreSQL (one time)
1. Download the Windows installer from https://www.postgresql.org/download/windows/ and run it.
2. When it asks for a password for the `postgres` user, use **`postgres`** (that is what `.env.example` expects; otherwise put your own password in `DATABASE_URL`).
3. Keep port **5432**. You can skip Stack Builder at the end.
4. PostgreSQL runs as a Windows service and starts with Windows. If it is stopped: press Win+R -> `services.msc` -> **postgresql-x64-&lt;version&gt;** -> Start.

### 2. Backend (http://localhost:4000), terminal 1
```powershell
cd SeatBooking\backend
copy .env.example .env
npm install
npm run db:setup      # creates the eventBooking database, its tables and the demo accounts (safe to re-run)
npm run dev
```
You should see `PostgreSQL connected successfully` and `Server running on http://localhost:4000`.
Check http://localhost:4000/health -> `{"status":"ok","services":{"postgres":"connected","redis":"not configured"}}`.

If startup fails, the message ends with a **Hint** telling you what to do (PostgreSQL not running, wrong password, database or tables missing, port in use).

### 3. Frontend (http://localhost:5173), terminal 2
```powershell
cd SeatBooking\frontend
copy .env.example .env
npm install
npm run dev
```
Open http://localhost:5173 and sign in with an account below. Vite forwards `/api` to the backend on port 4000.
To try the UI without a backend, set `VITE_USE_MOCK_AUTH=true` in `frontend/.env`.

### After pulling new modules
New modules can add database tables and packages. In `backend`, run the migrations once (safe to repeat):
```powershell
npm run migrate:up
```
For the test database too, see [Tests](#tests). When `package.json` changed (e.g. the dashboard added `recharts` to the frontend),
run `npm install` in that folder.

### Troubleshooting
| Problem | Fix |
|---|---|
| `Cannot find module '../lightningcss.win32-x64-msvc.node'` (or another `*.win32-x64-msvc.node`) | `node_modules` is incomplete (npm optional-dependency bug, or copied from another OS). In `frontend`: `Remove-Item -Recurse -Force node_modules` then `npm ci` |
| `Server startup failed: PostgreSQL: ... ECONNREFUSED` | PostgreSQL is not running: start the service (step 1.4) |
| `password authentication failed` | Put your PostgreSQL password in `DATABASE_URL` in `backend/.env` |
| `database "eventBooking" does not exist` / `Table "users" not found` | `npm run db:setup` in `backend` |
| `Port 4000 is already in use` | Close the other backend terminal, or change `PORT` in `backend/.env` |
| Login says "Network Error" | The backend is not running: start it (step 2) |

### Optional: Redis
Without Redis (`REDIS_URL` empty) everything works on one server: rate limits, seat holds, the seat cache and
hold expiry timers live in the backend's memory, and are lost when it restarts.
With Redis, holds use atomic Redis commands, expiry runs as BullMQ delayed jobs (they survive restarts) and
several backend instances can share the work. That is the production setup (Docker Compose uses it).
On Windows use [Memurai](https://www.memurai.com/) or Redis inside WSL, then set `REDIS_URL=redis://localhost:6379` in `backend/.env`.
The startup log says which mode is active: `Seat holds: Redis + BullMQ expiry worker` or `Seat holds: in memory`.

## Or with Docker
```bash
cp backend/.env.example backend/.env
docker compose up --build        # Postgres + Redis + backend + frontend; migrates + seeds automatically
```
Only the databases: `docker compose up -d postgres redis`, then follow steps 2 and 3 with `REDIS_URL=redis://localhost:6379`.

## Accounts (created by `npm run seed`)
| Role  | Email              | Password  |
|-------|--------------------|-----------|
| Admin | admin@seatbook.com | Admin@123 |
| User  | user@seatbook.com  | User@123  |

## Auth API  (import `docs/seatbook-auth.postman_collection.json` into Postman)
| Method | Path | Auth | Result |
|---|---|---|---|
| POST | /api/auth/register | - | 201 `{ user, accessToken }` (always role `user`) |
| POST | /api/auth/login | - | 200 `{ user, accessToken }` |
| GET | /api/auth/me | Bearer | 200 `{ user }` |
| POST | /api/auth/logout | Bearer | 204 |
| GET | /health | - | 200/503 postgres + redis status (redis: `not configured` when REDIS_URL is empty) |

Errors always look like `{ "message": "...", "code": "...", "details"?: [...] }`.

## Venues API (admin only, `docs/seatbook-venues.postman_collection.json`)
| Method | Path | Result |
|---|---|---|
| GET | /api/venues | 200 `{ venues }` |
| POST | /api/venues | 201 `{ venue }`. Body `{ name, city, address?, imageUrl? }`. 409 same name in the same city |
| GET | /api/venues/:id | 200 `{ venue }` |
| PATCH | /api/venues/:id | 200 `{ venue }` (any subset of the fields) |
| DELETE | /api/venues/:id | 204. 409 while the venue still has seat maps (or, later, events) |

## Seat maps API (admin only, `docs/seatbook-seat-maps.postman_collection.json`)
A seat map is the seat layout of one hall of a venue (e.g. "Audi 1" of PVR Icon). It is a grid of `rows` × `cols` cells;
each cell holds a seat (with a category) or is empty (an aisle). Rows without any seat are walkways.

| Method | Path | Result |
|---|---|---|
| GET | /api/seat-maps?venueId= | 200 `{ seatMaps }`: summaries with `seatCount` and `categoryCounts`, no seats. `venueId` is optional |
| POST | /api/seat-maps | 201 `{ seatMap }` with all `seats` |
| GET | /api/seat-maps/:id | 200 `{ seatMap }` with all `seats` |
| PUT | /api/seat-maps/:id | 200 `{ seatMap }`. Replaces details and the whole layout in one transaction |
| DELETE | /api/seat-maps/:id | 204 (its seats are deleted with it) |

Request body (POST and PUT), rows/cols are 0-based:
```json
{
  "venueId": "uuid",
  "name": "Audi 1",
  "stageLabel": "Screen",
  "rows": 10, "cols": 14,
  "seats": [{ "row": 0, "col": 0, "category": "premium" }, { "row": 0, "col": 1 }]
}
```
- `category`: `regular` (default) | `premium` | `vip` | `accessible`. `stageLabel` defaults to `Screen`.
- Limits: 1–30 rows, 1–40 columns, at least one seat, every seat inside the grid, one seat per cell.
- **Seat labels are computed by the server:** rows with seats get letters A, B, C… top to bottom (walkway rows are skipped),
  seats are numbered 1…n left to right (aisles are skipped). Example seat: `{ "id", "row": 2, "col": 5, "rowLabel": "C", "number": 5, "label": "C5", "category": "vip" }`.
- Errors: 400 per-field `details` (e.g. `seats.3`, `venueId: Venue not found`), 409 duplicate name in the same venue (case-insensitive).

## Events API
An event is a show in one hall (seat map) at a set time, with a ticket price for every seat category the hall uses.
Creating an event copies the hall's seats into `event_seats` (all `available`); the booking modules lock and book those rows.

**Admin** (`/api/admin/events`, admin only, `docs/seatbook-events.postman_collection.json`)

| Method | Path | Result |
|---|---|---|
| GET | /api/admin/events?status=&venueId= | 200 `{ events }`: every status, newest first |
| POST | /api/admin/events | 201 `{ event }` as a **draft** |
| GET | /api/admin/events/:id | 200 `{ event }` |
| PUT | /api/admin/events/:id | 200 `{ event }` (the whole event) |
| POST | /api/admin/events/:id/publish | 200 `{ event }`: on sale and visible to everyone |
| POST | /api/admin/events/:id/cancel | 200 `{ event }`: off sale, frees the hall's time slot |
| DELETE | /api/admin/events/:id | 204 |

Body (POST and PUT):
```json
{
  "seatMapId": "uuid",
  "title": "Dune: Part Three",
  "description": "IMAX 3D",
  "imageUrl": "https://...",
  "startsAt": "2026-12-12T13:00:00.000Z",
  "durationMinutes": 150,
  "prices": { "regular": 250, "premium": 350, "vip": 600 }
}
```
- `startsAt` is ISO 8601 **with a timezone** and must be in the future. Duration 15–720 minutes.
- Every seat category used in the hall needs a price (0–100000, at most 2 decimals); prices for categories the hall does not use are dropped.
- **One hall, one event at a time:** a database exclusion constraint rejects overlapping, non-cancelled events in the same hall (409, also under simultaneous requests). Back-to-back is fine.

| Action | Allowed when |
|---|---|
| edit | draft or published, not ended; the hall only while draft |
| publish | draft, before it starts |
| cancel | draft or published, before it ends |
| delete | draft or cancelled, and no booked seats (cancel a published event first) |

**Public** (`/api/events`, no login)

| Method | Path | Result |
|---|---|---|
| GET | /api/events?q=&city= | 200 `{ events }`: published events that have not ended, soonest first. `q` searches title and venue |
| GET | /api/events/:id | 200 `{ event }`; drafts and cancelled events are 404 |

Event shape: `{ id, title, description, imageUrl, startsAt, endsAt, durationMinutes, status, isPast, venue: { id, name, city, address }, seatMap: { id, name }, prices, minPrice, totalSeats, bookedSeats, availableSeats, publishedAt, cancelledAt, createdAt, updatedAt }`.

## Seat selection API (users)
| Method | Path | Auth | Result |
|---|---|---|---|
| GET | /api/events/:id/seats | optional | 200 seat map of a published event: `{ title, startsAt, stageLabel, rows, cols, prices, seats, myHold, holdSeconds, maxSeatsPerUser, open }` |
| POST | /api/events/:id/holds | Bearer | body `{ seatId }` → 201 `{ hold: { seatId, label, expiresAt } }` (200 if you already hold it) |
| DELETE | /api/events/:id/holds/:seatId | Bearer | 204: give the seat back |
| GET | /api/events/:id/holds/me | Bearer | 200 `{ hold: { seatIds, expiresAt } }` |

Each seat: `{ id, row, col, rowLabel, number, label, category, price, status: available | held | booked, heldByMe, holdExpiresAt? }`.
`seatId` is the event's own seat id (`event_seats.id`). Who holds a seat is never sent, only `heldByMe`.

**How a hold works**
- Selecting a seat holds it for `SEAT_HOLD_TTL_SECONDS` (default 300). All of a user's seats for one event share one
  timer: the first seat starts it, later seats join it, so the UI shows a single countdown.
- Atomic: a Lua script does `GET` → limit check → `SET key value PX ttl` in one step. When 25 users click the same seat at
  the same moment exactly one gets 201, the others 409 (covered by tests). At most `MAX_SEATS_PER_USER` (default 10) per user per event.
- Expiry: the Redis key expires by itself, and a BullMQ delayed job (`hold-expiry` queue) releases it and broadcasts
  `expired`. Releasing a seat cancels its job. A hold whose time has passed is always shown as available, even before the job ran.
- 409 when the seat is booked, held by someone else, the limit is reached or the event has started; 404 for unknown seats/events.
- Cache: the seat map is cached in Redis (`seats:<eventId>`, 60 s) and invalidated on every hold, release, expiry and event change.

**Live updates (Socket.IO, same port as the API)**
| Direction | Event | Payload |
|---|---|---|
| client → server | `event:join` / `event:leave` | `{ eventId }` (join answers `{ ok }`) |
| server → room `event:<id>` | `seat:update` | `{ eventId, seatId, status: available \| held \| expired \| confirmed \| cancelled, userId?, holdExpiresAt? }` |
| server → room `event:<id>` | `event:changed` | `{ eventId, reason: updated \| cancelled }`: reload the seat map |

`confirmed` and `cancelled` are sent by the booking module (next).

## Booking API (signed-in users)
| Method | Path | Result |
|---|---|---|
| POST | /api/bookings | body `{ eventId, seatIds }` → 201 `{ booking }`. Books seats **you currently hold** |
| GET | /api/bookings | 200 `{ bookings }`: your bookings, newest first |
| GET | /api/bookings/:id | 200 `{ booking }`; someone else's booking is 404 (admins may view any) |
| POST | /api/bookings/:id/cancel | 200 `{ booking }`: cancelled, seats released |

Booking: `{ id, code: "SB-7K2M9Q", status: confirmed | cancelled, seatCount, totalAmount, seats: [{ eventSeatId, label, category, price }], event: {...}, user: {...}, canCancel, createdAt, cancelledAt, cancelledBy: user | event }`.

**How a booking is made (no double booking, even under concurrent requests)**
1. Every seat must be held by you right now in Redis, otherwise 409 "Your seat hold has expired. Please select your seats again." Nothing is booked.
2. One PostgreSQL transaction: lock the event row (`FOR SHARE`, so it cannot be cancelled meanwhile), lock the seat rows
   (`SELECT … FOR UPDATE`, in id order so two bookings never deadlock), check every seat is still `available`,
   insert the reservation + its seats (label and price copied for the ticket), mark the seats `booked`. All or nothing.
3. A partial unique index (`reservation_seats (event_seat_id) WHERE active`) makes a second active booking of a seat impossible.
4. After commit: your holds and their expiry jobs are removed, the seat cache is cleared, `confirmed` is broadcast to everyone viewing the event.

The same booking sent several times at once (double click) creates exactly one reservation; users racing for the last seat: one wins (covered by tests).

**Cancelling**: allowed for confirmed bookings until the event starts. Seats become `available` again and `cancelled` is broadcast.
When an admin cancels an event, all its bookings are cancelled (`cancelledBy: "event"`). Events with bookings cannot be deleted.

## Reservations API (admin only)
| Method | Path | Result |
|---|---|---|
| GET | /api/admin/reservations?eventId=&status= | 200 `{ reservations }`: every booking, newest first, same shape as a booking above (with the customer in `user`). Both filters optional; `status` is `confirmed` or `cancelled` |

401 without a token, 403 for users, 400 for an invalid `eventId` or `status`.
The admin Reservations page shows these with totals (bookings, seats sold, revenue from confirmed bookings, cancelled),
status tabs, an event filter and a search on code, customer, event and seat. It refreshes every 30 seconds.

## Dashboard API (admin only)
| Method | Path | Result |
|---|---|---|
| GET | /api/admin/dashboard?days=7\|30\|90&tz=Asia/Kolkata | 200 `{ dashboard }` (defaults: 30 days, UTC) |

`dashboard`:
- `kpis`: `revenue`, `revenueChange` (% vs the previous period of the same length, `null` when there was nothing before),
  `bookings`, `bookingsChange`, `seatsSold`, `cancelled`, `cancelledByEvent`, `averageOrder`, `upcomingEvents`, `draftEvents`,
  `occupancy` (% of seats booked across upcoming events), `upcomingSeats`, `upcomingBooked`
- `revenueByDay`: one row per calendar day **in `tz`** (zeros included): `{ date, revenue, bookings, seats }`
- `seatsByCategory`: always all four categories in a fixed order: `{ category, seats, revenue }`
- `revenueByVenue` (highest first), `upcomingEvents` (soonest first, with `occupancy`), `recentBookings` (latest 6)

Figures "in the period" count bookings **made** in the last `days` days; revenue counts confirmed bookings only.
Occupancy is about published events that have not ended. 400 for other `days` values or an unknown time zone.

**The dashboard page**: one date-range filter (7 / 30 / 90 days) above everything, KPI tiles with the change vs the
previous period (arrow + text, not colour alone), revenue per day (line with crosshair tooltip), tickets by seat category
(segmented bar + legend: easier to compare than a pie), seats filled per upcoming event (meter list), revenue by venue
(ranked bars) and the latest bookings. Every chart has a **Table** view with the same numbers. Chart colours are tokens
in `frontend/src/index.css` (`--chart-*`), checked for colour-blind safety; a category keeps its colour everywhere.

### Data model so far
```
users
venues      1 ── n  seat_maps     (RESTRICT: a venue with seat maps cannot be deleted)
seat_maps   1 ── n  seats         (CASCADE)
seat_maps   1 ── n  events        (RESTRICT)   EXCLUDE: no overlapping non-cancelled events per hall
events      1 ── n  event_prices  (CASCADE)    one price per seat category
events      1 ── n  event_seats   (CASCADE)    this event's copy of every seat: available | booked
seats       1 ── n  event_seats   (RESTRICT)
events      1 ── n  reservations  (RESTRICT)   booking history is kept
users       1 ── n  reservations  (RESTRICT)
reservations 1 ── n reservation_seats (CASCADE)  UNIQUE (event_seat_id) WHERE active: one active booking per seat
```
Because `event_seats` references `seats`, a hall that events use can still be **renamed**, but its seats cannot be re-drawn,
it cannot move to another venue and it cannot be deleted (409). Seat holds are kept in Redis, so the database only knows `available` / `booked`.

## Backend structure
```
backend/
  migrations/        node-pg-migrate files (one table per module)
  seeds/             idempotent seed scripts
  tests/             vitest + supertest (uses .env.test -> database eventBooking_test)
  scripts/           create-db.ts (npm run db:create)
  check-db.ts        connectivity check (npm run check-db)
  src/
    config/          env (zod-validated), db (pool + withTransaction), redis, logger
    routes/          *.routes.ts       URL -> middleware -> controller
    controllers/     *.controller.ts   HTTP in/out only
    services/        *.service.ts      business rules
    repositories/    *.repository.ts   SQL only
    validators/      *.validator.ts    zod schemas
    models/          *.model.ts        TypeScript types
    middleware/      auth, role (RBAC), validate (body/params/query), rateLimiter (Redis or in-memory), error, notFound
    stores/          holdStore (Redis Lua or memory), seatCache
    queues/ workers/ BullMQ hold-expiry queue + worker
    realtime/        Socket.IO server and seat update broadcasts
    utils/           AppError, jwt, password, seatLabels (row letters + seat numbers), startupErrors
    app.ts  server.ts
```
Adding a module = migration + model + repository + service + validator + controller + routes file + one `app.use(...)` line in `app.ts`.

## Tests
Tests use their own database, `eventBooking_test` (see `backend/.env.test`). One-time setup, in `backend` (PowerShell):
```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/eventBooking_test"
npm run db:create
npm run migrate:up
Remove-Item Env:DATABASE_URL
```
Then run `npm test` whenever you like. That runs the seat-hold tests with the in-memory store.
To run them against Redis + BullMQ (Redis running locally, uses database 1):
```powershell
$env:REDIS_URL="redis://localhost:6379/1"; npm test; Remove-Item Env:REDIS_URL
```

## Frontend structure
```
frontend/src
  api/             axios client + interceptors
  components/      ui (shadcn-style) | common (DataTable, FormDialog, ConfirmDialog...) | layout (Admin/User)
  features/        auth | events (public: types, api, cards) | booking (seat picker, holds, live updates)
                   | bookings (confirm, ticket, my bookings, cancel)
                   | admin/venues | admin/seat-maps | admin/events
                   (each: api, hooks, components, schema)
                   seat-maps/components/SeatGridEditor.tsx = the drag-to-paint layout editor
  pages/ routes/ providers/ lib/ hooks/
```
