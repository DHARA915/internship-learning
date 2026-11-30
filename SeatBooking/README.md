# SeatBook: real-time event / movie seat booking

React + Vite + Tailwind v4 + shadcn-style UI + TanStack Query/Table | Node + Express 5 + **TypeScript** | PostgreSQL | Redis | BullMQ | Socket.IO

Built **module by module**. Done so far: **Auth (login / register / me / logout)**.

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
Only needed when the app runs on several servers, and later for the BullMQ seat-expiry jobs.
On Windows use [Memurai](https://www.memurai.com/) or Redis inside WSL, then set `REDIS_URL=redis://localhost:6379` in `backend/.env`.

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
    middleware/      auth, role (RBAC), validate, rateLimiter (Redis or in-memory), error, notFound
    queues/ workers/ BullMQ (seat-expiry module)
    utils/           AppError, jwt, password, startupErrors (readable connection errors + hints)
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
Then run `npm test` whenever you like.

## Frontend structure
```
frontend/src
  api/             axios client + interceptors
  components/      ui (shadcn-style) | common (DataTable, FormDialog, ConfirmDialog...) | layout (Admin/User)
  features/        auth (+ booking, events, reservations, admin as they are built)
  pages/ routes/ providers/ lib/ hooks/
```
