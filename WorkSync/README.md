# WorkSync

HRMS built module by module. React + TypeScript frontend, Express + PostgreSQL backend.

> Status: **project setup only** — folder structure, tooling and dependencies. No modules are built yet.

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
├── backend/
│   ├── src/
│   │   ├── config/           # env (zod-validated), logger, database (knex)
│   │   ├── modules/          # feature modules → submodules (routes/controller/service/repository/validator)
│   │   │   └── employee/  employees/  departments/  designations/  locations/
│   │   ├── middlewares/      # errorHandler, notFound (auth, validate … later)
│   │   ├── database/         # migrations/, seeders/
│   │   ├── services/         # cross-module services (mail, storage … later)
│   │   ├── utils/            # AppError …
│   │   ├── constants/  types/  docs/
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
npm run db:migrate
npm run dev

# 3. Frontend → http://localhost:5173
cd frontend
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run dev
```

## Scripts

| | Frontend | Backend |
|---|---|---|
| Dev server | `npm run dev` | `npm run dev` |
| Type check | `npm run typecheck` | `npm run typecheck` |
| Lint / format | `npm run lint` / `npm run format` | `npm run lint` / `npm run format` |
| Tests | `npm test` | `npm test` |
| Build | `npm run build` | `npm run build` → `npm start` |
| Database | — | `db:migrate`, `db:rollback`, `db:make-migration <name>`, `db:seed`, `db:make-seed <name>` |
