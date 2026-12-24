# WorkSync

HRMS built module by module. React + TypeScript frontend, Express + PostgreSQL backend.

> Status: setup, **Auth (login)**, app layout (sidebar + header) and **Employee → Employees** (list, card view, search, filters, create / edit / archive / delete, export).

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
│   │   ├── constants/
│   │   ├── app.ts            # builds the Express app (used by tests)
│   │   └── server.ts         # starts the server + graceful shutdown
│   ├── tests/                # unit/, integration/, fixtures/, helpers/
│   ├── scripts/              # storage check / migrate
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
cp -n .env.example .env       # first time only; -n keeps an .env you already have. Windows (PowerShell): if (!(Test-Path .env)) { copy .env.example .env }
npm install
npm run db:migrate            # creates the users table
npm run db:seed               # Super Admin (prints a one-time password) + 30 demo employees, lookups and a month of demo check-ins / check-outs
npm run dev

# 3. Frontend → http://localhost:5173
cd frontend
cp -n .env.example .env       # first time only; -n keeps an .env you already have. Windows (PowerShell): if (!(Test-Path .env)) { copy .env.example .env }
npm install
npm run dev
```

## Sign in

Open http://localhost:5173 → you are sent to **/login**. The first `npm run db:seed` creates the Super Admin `admin` and prints a
one-time password **once** in the terminal; the first sign-in asks for a new one (at least 15 characters). To choose it yourself, set
`SEED_ADMIN_PASSWORD` in `backend/.env` before seeding. An admin who already exists keeps their password: change it in the app
(account menu → Change password). Before any real deployment also set a private `JWT_SECRET` in `backend/.env`.

How it works:
- `POST /api/auth/login` checks the bcrypt-hashed password and sets an **httpOnly** session cookie
  (signed JWT, not readable by JavaScript; `Secure` in production). Login is rate-limited (10 failed tries / 15 min for one username from one
  address, and 30 / min per address), so one person's wrong passwords never lock the others out.
- `GET /api/auth/me` returns the signed-in user (401 when signed out); `POST /api/auth/logout` clears the cookie and
  ends that session on the server (`revoked_tokens`), so a copy of it stops working at once; other devices stay signed in.
- Frontend: `ProtectedRoute` redirects signed-out users to `/login?redirect=…`; `GuestRoute` keeps signed-in users off `/login`.
  The current user is cached by TanStack Query (`useCurrentUser`); a 401 from any API call signs the user out.

## Employee module

| URL | Page |
|---|---|
| `/employee/employee-view` | Employees list: search, list/card toggle, filter drawer, Actions (export, bulk archive / un-archive / delete), Select (N), Active / Inactive, sortable columns, column chooser, pagination |
| `/employee/employee-view-new` | Add New Employee — 3 steps: Personal, Work, Bank information |
| `/employee/employee-view-update/:id` | Edit employee (same wizard) |
| `/employee/employee-view/:id` | Employee profile |

**Photos:** click the photo box on the Add/Edit form (JPG, PNG or WebP, max 5 MB; checked by file content, SVG not allowed).
Files are stored in `backend/uploads/employees/` (git-ignored) and served at `/uploads/...` to signed-in users only;
changing, removing or deleting the employee deletes the old file.

### Work Schedules (`/employee/work-schedules`)

Three tabs, each shown for its own view permission (Roles & permissions → Employee → Work Schedules):

- **Rotating Shift Assign / Rotating Work Type Assign** — an employee follows a rotation from Configuration (an ordered list of shifts or
  work types) and moves to the next step *after N days*, on a *weekday* (Weekend) or on a *day of the month* (Monthly). Current shift,
  next switch and next shift are worked out from the start date and the rule (`backend/src/utils/rotation.ts`), and an hourly job copies
  today's step into the employee's work info. **Archive** (Active tab → Archived tab, **Un-Archive** brings it back), edit and delete work
  one by one or from the Actions menu on the selected rows. Admin and HR Manager manage everyone, a reporting manager the team, an
  employee only sees their own. The Create form can add a new rotation inline ("Create Rotating Shift").
  A rotation and a shift (or work type) request never run together: assigning is refused while the employee has an open request, and a
  request, an approval or a manual shift / work type change on the employee is refused while a rotation is active. Each message names the
  cause and appears under its field.
- **Shift Roster** — a day-by-day grid (one row per employee, one column per day, scrolls sideways). Each cell is worked out as:
  roster change, else approved shift request / swap, else rotation, else the employee's own shift; days a shift has no schedule for show OFF.
  Employees see only their own row; HR Executive sees everyone; people with the *Shift Roster → Edit* permission (HR, reporting managers for
  their team) click a day from **today on** to set a shift or a day off for one day or a range, or remove the change. Past days are history.
  Export to CSV needs *Shift Roster → Export*.

API: `/api/rotating-shift-assigns` and `/api/rotating-work-type-assigns` (list, options, create, update, `bulk-active`, `bulk-delete`),
`/api/shift-roster` (grid, `entries` to edit, `export`, `options`).

### Employee Dashboard (`/employee/dashboard`)

One page, three dashboards: the **scope** of the *Employee Dashboard → View* permission picks which one (Roles & permissions):
**all** → company (HR: request cards, work type / shift / department donuts, employees per manager, hire vs turnover, job positions by
department, new employees, documents to expire), a **team** scope → the same for you and your reports (reporting managers), **own** →
a personal page (my requests and swaps to answer, my next 7 days of shifts, my rotations, my documents to expire). Request cards only show
for lists you may view and link to them. **Customize** shows, hides and drags widgets into order, saved per user.
Charts use [Recharts](https://recharts.org); the building blocks (`StatCard`, `ChartCard`, `DonutChart`, `HorizontalBarChart`,
`SeriesChart`, `ListCard`, `DashboardHeader`, `CustomizeDashboard`) are in `frontend/src/components/common/dashboard` for other dashboards.
Turnover counts archived employees by the date they were archived.

### Employee profile → Work Type & Shift

The employee's own Work Type Request, Rotating Work Type, Shift Request, Shift Allocation and Rotating Shift lists, each with its count.
They are the Requests and Work Schedules lists limited to that employee; each section shows only if you may view it for them, and Create /
Edit / Approve / Archive / Delete follow your permissions and their reach (all, your team, or only you).

Hovering **Employee** in the sidebar opens its submenu (Dashboard, Employees, Organization Chart, Requests, Work Schedules,
Policies & Discipline, Configuration); items other than Employees show a placeholder until those modules are built.

API (all require a session): `GET/POST /api/employees`, `GET/PUT/DELETE /api/employees/:id`, `GET /api/employees/ids`,
`GET /api/employees/export`, `POST/DELETE /api/employees/:id/photo`, `POST /api/employees/archive`, `POST /api/employees/bulk-delete`, `GET /api/lookups/employee`.

## Reusable list building blocks (frontend)

Every list page should use these instead of writing its own table / filter:

| Component | Where | What you pass |
|---|---|---|
| `DataTable<T>` | `components/common/DataTable` | `rows`, `columns` (`{ key, header, sortKey?, width?, cell?, text? }`), optional `primaryColumn` (pinned), `sort` + `onSort`, `selection`, `rowActions`, `actionsHeader`, `loading`, `empty` |
| `ColumnChooser` | `components/common/DataTable` | all optional `columns`, `visible` keys, `onChange`, `onReset` |
| `RowActionButton` | `components/common/DataTable` | `label`, `tone` (`light` / `danger` / `success`), icon as child |
| `FilterDrawer` | `components/common/FilterDrawer` | `title`, `sections` (fields: `text`, `select` (searchable), `segmented`, `dateRange`), `values`, `onApply` |
| `AppliedFilters` + `describeFilters` | `components/common/FilterDrawer` | chips built from the same `sections` + `values`; `onRemove`, `onClearAll`, optional `onSave` |

Example: `modules/employee/submodules/employees/constants/columns.tsx` and `constants/filters.tsx` are the only
employee-specific pieces; `EmployeeListPage` wires them into the shared components.

## Permissions (one registry for every module)

Every permission lives in `backend/src/permissions`, the single source of truth:

```
backend/src/permissions/
  permission.types.ts           # scopes, field access, actions (with column labels), module shape, helpers
  roles.ts                      # the five system roles (name, parent, field access)
  modules/
    employee.permissions.ts     # each module: its features (role-editor rows), typed keys, default grants per role
    payroll.permissions.ts
    settings.permissions.ts
    access.permissions.ts
  registry.ts                   # joins the modules, checks them at start-up, exports the catalog
  index.ts                      # import everything permission-related from here
```

- Keys are always `module.feature.action` (for example `employee.shift_request.approve`). Code checks keys, never role names.
- Scopes: `own`, `direct_reports`, `all_reports`, `department`, `company`, `all` (the widest one wins when roles overlap).
- `npm run db:seed` syncs the registry into the database: it adds new permissions and their default grants and never overwrites
  changes made in **Settings → Roles & permissions**. No migration is needed for a new permission; write one only to rename or
  remove a key (so existing grants move with it).
- The role editor takes module and action labels from the server, so a new module appears there by itself.
- `backend/tests/unit/access/permissions/permissions.registry.test.ts` fails if a key is declared twice, a default grant or typed key points to a missing
  permission, an action has no label, or any backend or frontend code uses a key the registry does not declare.

**Adding a module:** create `modules/<module>.permissions.ts` (copy `payroll.permissions.ts`), add it to `MODULE_DEFS` in
`registry.ts`, add the keys the UI checks to `frontend/src/hooks/auth/usePermission.ts`, then run `npm run db:seed`.

## Scripts

| | Frontend | Backend |
|---|---|---|
| Dev server | `npm run dev` | `npm run dev` |
| Type check | `npm run typecheck` | `npm run typecheck` |
| Lint / format | `npm run lint` / `npm run format` | `npm run lint` / `npm run format` |
| Tests | `npm test` | `npm test` |
| Build | `npm run build` | `npm run build` → `npm start` |
| Database | — | `db:migrate`, `db:rollback`, `db:make-migration <name>`, `db:seed`, `db:make-seed <name>` |
| File storage | — | `storage:check`, `storage:migrate` (see below) |

## File storage (photos and documents)

By default uploads stay in `backend/uploads`. To keep them in a private cloud bucket instead (Backblaze B2, Cloudflare R2 or any
S3-compatible service), set these in `backend/.env` (never commit it):

```
STORAGE_DRIVER=s3
S3_ENDPOINT=https://s3.<region>.backblazeb2.com
S3_REGION=<region>
S3_BUCKET=<bucket name>
S3_ACCESS_KEY_ID=<key id>
S3_SECRET_ACCESS_KEY=<application key>
```

Backblaze B2 setup: create a free account, then a **private** bucket, then an Application Key limited to that bucket (read and write).
The endpoint and region are shown on the bucket page. Then, from `backend`:

1. `npm run storage:check` writes, reads and deletes a test file to prove the settings work.
2. `npm run storage:migrate` uploads the existing files (add `-- --delete-local` to remove the local copies afterwards).

Uploads are still validated by the server, then moved to the bucket; the database keeps the same `/uploads/…` URLs. Files are only
served through the API after the usual sign-in and permission checks, so the bucket never needs to be public.

## Deploy on Render

`render.yaml` (at the top of the repository) sets up the backend and the website. The database comes first and by hand, so your data is in it before the
backend starts for the first time.

1. **On your computer**, change the passwords of the accounts that will be online (account menu → Change password), then in `backend` run
   `npm run db:migrate` and, with the bucket settings in `.env`, `npm run storage:migrate`.
2. **On Render**, New → Postgres: region **Singapore** (as in `render.yaml`), and the same main version as `pg_dump --version` shows on your computer.
3. **Copy the data** into it, once, while it is still empty (take the *External Database URL* from its page):
   ```bash
   pg_dump --no-owner --no-privileges -Fc "<DATABASE_URL in backend/.env>" -f worksync.dump
   pg_restore --no-owner --no-privileges -d "<External Database URL>?sslmode=require" worksync.dump
   ```
   Keep `worksync.dump` private: it holds all the data (git ignores `*.dump`).
4. **New → Blueprint**, choose this repository. Render reads `render.yaml` and asks for `DATABASE_URL` (the *Internal Database URL*) and the `S3_*` values.
5. **Check the two addresses** Render gave. When a name was already taken it adds something to it: then put the real addresses in `render.yaml`
   (the two `destination` lines and `CORS_ORIGIN`), commit and push.
6. **Try it**: sign in with each role, open an old file, upload a new one.

Never run `db:seed` or a `db:reset-...` command on the live database. A free web service sleeps when nobody uses it (the first visit then takes about a
minute), and a free database expires after 30 days: keep the dump, and make a new one before that.
