# SeatBook: real-time event / movie seat booking

React + Vite + Tailwind v4 + shadcn-style UI + TanStack Query/Table | Node + Express 5 + **TypeScript** | PostgreSQL | Redis | BullMQ | Socket.IO

Built **module by module**. Done so far: **Auth (login / register / me / logout)**.

## Setup

### 1. Databases
```bash
docker compose up -d postgres redis
```
PostgreSQL: `postgresql://postgres:postgres@localhost:5432/eventBooking`

### 2. Backend  (http://localhost:4000)
```bash
cd backend
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run migrate:up            # creates tables
npm run seed                  # creates the admin + user accounts
npm run check-db              # optional: confirms Postgres + Redis are reachable
npm run dev
```
Open http://localhost:4000/health -> `{"status":"ok", "services":{"postgres":"connected","redis":"connected"}}`

### 3. Frontend  (http://localhost:5173)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
`VITE_USE_MOCK_AUTH=false` means the UI talks to the real API (Vite proxies `/api` to port 4000).

### Or everything in Docker
```bash
cp backend/.env.example backend/.env
docker compose up --build        # migrates + seeds automatically
```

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
| GET | /health | - | 200/503 postgres + redis status |

Errors always look like `{ "message": "...", "code": "...", "details"?: [...] }`.

## Backend structure
```
backend/
  migrations/        node-pg-migrate files (one table per module)
  seeds/             idempotent seed scripts
  tests/             vitest + supertest (uses .env.test -> database eventBooking_test)
  check-db.ts        connectivity check
  src/
    config/          env (zod-validated), db (pool + withTransaction), redis, logger
    routes/          *.routes.ts       URL -> middleware -> controller
    controllers/     *.controller.ts   HTTP in/out only
    services/        *.service.ts      business rules
    repositories/    *.repository.ts   SQL only
    validators/      *.validator.ts    zod schemas
    models/          *.model.ts        TypeScript types
    middleware/      auth, role (RBAC), validate, rateLimiter (Redis), error, notFound
    queues/ workers/ BullMQ (seat-expiry module)
    utils/           AppError, jwt, password
    app.ts  server.ts
```
Adding a module = migration + model + repository + service + validator + controller + routes file + one `app.use(...)` line in `app.ts`.

## Tests
```bash
createdb eventBooking_test          # or create it in pgAdmin
cd backend && NODE_ENV=test npm run migrate:up   # PowerShell: $env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/eventBooking_test"; npm run migrate:up
npm test
```

## Frontend structure
```
frontend/src
  api/             axios client + interceptors
  components/      ui (shadcn-style) | common (DataTable, FormDialog, ConfirmDialog...) | layout (Admin/User)
  features/        auth (+ booking, events, reservations, admin as they are built)
  pages/ routes/ providers/ lib/ hooks/
```
