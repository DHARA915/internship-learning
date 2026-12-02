# WorkSync

HRMS built module by module. React + TypeScript frontend, Express + PostgreSQL backend.

> Status: project setup + **Auth (login)** module. Next: app layout, then the Employee module.

## Stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite 7, React Router 7, Redux Toolkit, TanStack Query / Table / Virtual, axios, react-hook-form + zod, Tailwind CSS 4, shadcn/ui (Radix), class-variance-authority, lucide-react, sonner |
| Backend | Node 20+, Express 5, TypeScript, PostgreSQL, Knex (migrations / seeders / query builder), zod, pino, helmet, cors, compression, express-rate-limit |
| Quality | ESLint 9, Prettier, Vitest, Testing Library, Supertest |

## Folder structure

```
WorkSync/
├── frontend/
│   ├── src/
│   │   ├── app/              # main.tsx, App.tsx, providers/ (Redux, Query, Toaster)
│   │   ├── routes/           # root router, paths.ts (URL builders), guards/
│   │   ├── modules/          # feature modules → submodules
│   │   │   └── employee/
│   │   │       ├── constants/  types/
│   │   │       └── submodules/
│   │   │           ├── employees/     pages/ components/ schemas/ services/ types/
│   │   │           ├── departments/   (same shape)
│   │   │           ├── designations/  (same shape)
│   │   │           └── locations/     (same shape)
│   │   ├── components/
│   │   │   ├── ui/           # shadcn/ui primitives (cva variants)
│   │   │   ├── common/       # composed reusable components (DataTable, PageHeader, …)
│   │   │   └── layout/       # AppLayout, Sidebar, Header
│   │   ├── hooks/            # ALL custom hooks
│   │   │   ├── common/       # useDebounce, useDisclosure, useTheme …
│   │   │   ├── store/        # typed useAppDispatch / useAppSelector
│   │   │   └── queries/      # TanStack Query hooks per module (queries/employee/…)
│   │   ├── store/            # Redux Toolkit store + slices (client/UI state only)
│   │   ├── services/http/    # axios client, ApiError, endpoints
│   │   ├── lib/              # cn(), queryClient
│   │   ├── utils/            # pure functions (date, string, url …)
│   │   ├── helpers/          # app-aware helpers (filters, table, form errors …)
│   │   ├── constants/  config/  types/  styles/  assets/
│   └── tests/                # setup/, unit/
│
├── backend/                # layered architecture: route → controller → service → repository
│   ├── src/
│   │   ├── config/           # env (zod-validated), logger, database (knex)
│   │   ├── routes/           # URL → middleware → controller wiring (index.ts mounts all at /api)
│   │   ├── controllers/      # HTTP layer: read request, call service, send response
│   │   ├── services/         # business logic (no req/res, no SQL)
│   │   ├── repositories/     # database access (only layer that queries the DB)
│   │   ├── validators/       # zod request schemas
│   │   ├── middlewares/      # authenticate, validate, rateLimiter, errorHandler, notFound
│   │   ├── database/         # migrations/, seeders/
│   │   ├── types/            # shared TS types (user, auth, express augmentation)
│   │   ├── utils/            # AppError, cookie options …
│   │   ├── constants/  docs/
│   │   ├── app.ts            # builds the Express app (used by tests)
│   │   └── server.ts         # starts the server + graceful shutdown
│   ├── tests/                # unit/, integration/, fixtures/, helpers/
│   ├── logs/  scripts/
│   └── knexfile.ts
│
└── docker-compose.yml        # optional local PostgreSQL
```

## Run locally

Needs Node 20+ and PostgreSQL (installed, or `docker compose up -d`).

```bash
# 1. Database (skip if using Docker)
psql -U postgres -c "CREATE USER worksync WITH PASSWORD 'worksync' CREATEDB;"
psql -U postgres -c "CREATE DATABASE worksync OWNER worksync;"

# 2. Backend  → http://localhost:5000/api/health
cd backend
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run db:migrate            # creates the users table
npm run db:seed               # creates the admin user (admin / admin)
npm run dev

# 3. Frontend → http://localhost:5173
cd frontend
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run dev
```

## Sign in

Open http://localhost:5173 → you are sent to **/login**. Development account: **admin / admin**
(created by `npm run db:seed`; the "Demo Credentials" box only shows in development builds).
**Change this password before any real deployment**, and set a private `JWT_SECRET` in `backend/.env`.

How it works:
- `POST /api/auth/login` checks the bcrypt-hashed password and sets an **httpOnly** session cookie
  (signed JWT, not readable by JavaScript; `Secure` in production). Login is rate-limited (10 failed tries / 15 min / IP).
- `GET /api/auth/me` returns the signed-in user (401 when signed out); `POST /api/auth/logout` clears the cookie.
- Frontend: `ProtectedRoute` redirects signed-out users to `/login?redirect=…`; `GuestRoute` keeps signed-in users off `/login`.
  The current user is cached by TanStack Query (`useCurrentUser`); a 401 from any API call signs the user out.

## Scripts

| | Frontend | Backend |
|---|---|---|
| Dev server | `npm run dev` | `npm run dev` |
| Type check | `npm run typecheck` | `npm run typecheck` |
| Lint / format | `npm run lint` / `npm run format` | `npm run lint` / `npm run format` |
| Tests | `npm test` | `npm test` |
| Build | `npm run build` | `npm run build` → `npm start` |
| Database | — | `db:migrate`, `db:rollback`, `db:make-migration <name>`, `db:seed`, `db:make-seed <name>` |
