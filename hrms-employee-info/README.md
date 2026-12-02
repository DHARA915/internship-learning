# PeopleHub – Operations › Employee Information

An HRMS module modelled on the **Operations → Employee Information** area of common HR suites:
employee list with views, filters, column chooser, bulk actions and pagination; a sectioned
add/edit form with tabular sections; a record view; and Department / Designation / Location masters.

**Stack:** TypeScript everywhere
- Frontend: React 18 + Vite, Tailwind CSS 3, `class-variance-authority` for component variants
- Backend: Node.js + Express
- Database: PostgreSQL (`pg`, plain SQL migrations)

## Features

**Employee list**
- System views: All, Active, Inactive, New Hires (30 days), Without Reporting Manager
- Search by ID, name, nick name, or email
- Filter panel: tick a field, choose a condition, enter a value
  - Text fields: is, isn't, contains, doesn't contain, starts with, ends with, is empty
  - Pick-list and lookup fields: is or isn't, with multi-select
  - Date fields: on, before, after, between, today, this week, this month, this year
- Applied filters appear as chips you can remove one at a time
- Click a column header to sort; choose which columns to show (remembered per browser)
- Records per page (10–100), page navigation, and a "1 - 10 of N" counter
- Row hover actions: Edit and Delete (with a confirmation dialog)
- Bulk selection: Mass Update, Export, and Delete (with a confirmation dialog)
- Export to CSV for the current filters or the selected rows

**Add / Edit Employee**
- Sections: Basic Information, Work Information, Hierarchy Information, Personal Details,
  Identity Information (UAN / PAN / Aadhaar), Contact Details, and Separation Information
- Tabular sections with Add Row and remove: Work experience, Education Details, Dependent Details
- Age and Current Experience are calculated automatically
- Validation on both client and server: required fields, email/PAN/Aadhaar/UAN/phone formats,
  duplicate Employee ID or email, exit date not before joining date
- The server also rejects a reporting manager that would create a circular hierarchy
- Buttons: Submit, Submit and New, Cancel (asks to discard unsaved changes)

**Record view**
- Profile header with Edit and Delete, and previous/next record buttons
- Tabs: Profile (including system fields), Work experience, Education, Dependents, Reportees

**Masters (Department, Designation, Location)**
- Add, edit and delete in a modal
- Parent department for departments
- Deleting a record that employees still use is blocked

## UI: design, light/dark mode and component variants

The UI follows the look of the open-source Horilla HR (v2.4) employee module: brand colour `#E54F38`,
Inter font, white sidebar with pill nav items, round header icon chips, separated-cell data grid,
card view, right-side filter drawer, 3-step create wizard and SweetAlert-style confirmations.
It uses its own name and logo (PeopleHub); no Horilla code or assets are copied.

**Light / dark mode.** The sun/moon chip in the header switches theme. The choice is saved per browser;
until then the OS setting is followed. `index.html` applies it before first paint, so there is no flash.

**Colours.** Every colour is a CSS variable in `client/src/index.css`: light values under `:root`,
dark values under `.dark`. `client/tailwind.config.ts` maps them to names such as `primary`, `ink`,
`surface`, `line` and `canvas`, so components need no `dark:` classes. Re-theming means editing that one file.

**Components.** Each component in `client/src/components/ui/` exposes typed variants through `cva`:

| Component | Variants |
|---|---|
| `Button` | `variant`: primary · outline · outlinePrimary · secondary · danger · icon · iconDanger · chip · ghost · link · linkDanger; `size`: sm · md · lg · toggle · row · chip · iconSm; `active` |
| `Badge` / `StatusBadge` / `Dot` | `tone`: neutral · primary · success · warning · danger (Dot: online · offline · success · danger); `size` |
| `Input` / `Select` / `Textarea` | `look`: form · filter; `state`: default · invalid; `size`: sm · md · lg |
| `FormRow` | `layout`: stacked · horizontal; `look`: form · filter |
| `Avatar` | `size`: xs · sm · md · lg · xl; `status`: online · offline |
| `Card` | `look`: list · panel · plain |
| `Modal` / `ConfirmDialog` | `size`: sm · md · lg; `tone`: danger · primary |
| `Alert` | `tone`: danger · success · info |
| `Table` / `Th` / `Td` / `Tr` | `variant`: grid · tabular; `pin`: left · left2 · right (sticky columns); `sortable`; `interactive`; `selected` |
| `Tab` | `active` |
| `SearchBox` | `look`: page · find · plain; `width`: auto · md |
| `Dropdown` / `MenuItem` | `align`: left · right; `tone`: default · danger; `selected` |

## Database

Tables are created by `server/db/migrations/001_init.sql`:

| Table | Purpose |
|---|---|
| `employees` | All employee fields, FKs to department/designation/location, self-FK `reporting_manager_id`, audit columns |
| `departments`, `designations`, `locations` | Lookup masters (`ON DELETE RESTRICT` from employees) |
| `employee_work_experience`, `employee_education`, `employee_dependents` | Tabular sections (`ON DELETE CASCADE`) |
| `schema_migrations` | Applied migration tracking |

## Run locally

Requirements: Node 18+, plus either Docker or PostgreSQL 13+.

```bash
# 1. Database — option A: Docker (easiest)
docker compose up -d

# 1. Database — option B: your own PostgreSQL install
psql -U postgres -c "CREATE USER hrms WITH PASSWORD 'hrms' CREATEDB;"
psql -U postgres -c "CREATE DATABASE hrms OWNER hrms;"

# 2. API (port 5000)
cd server
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run seed                # runs migrations + inserts sample data
npm run dev                 # tsx watch

# 3. UI (port 5173, proxies /api to :5000) – in another terminal
cd client
npm install
npm run dev
```

Open http://localhost:5173.
For a single-port setup, run `npm run build` in both `client/` and `server/`, then `npm start` in `server/`.
To typecheck either app, run `npm run typecheck` in its folder.
The server then serves the built UI at http://localhost:5000.

## REST API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/employees` | `page`, `per_page`, `sort`, `order`, `view`, `search`, `filters` (JSON `[{field, op, value}]`) |
| GET | `/api/employees/:id` | Includes tabular rows, reportees, prev/next ids |
| POST | `/api/employees` | Create (422 validation, 409 duplicate) |
| PUT | `/api/employees/:id` | Update |
| DELETE | `/api/employees/:id` | Delete |
| POST | `/api/employees/bulk-delete` | `{ ids }` |
| POST | `/api/employees/mass-update` | `{ ids, field, value }` |
| GET | `/api/employees/export` | CSV; same query params as the list, plus an optional `ids` |
| GET | `/api/employees/views`, `/api/employees/options`, `/api/meta` | Views, manager lookup, pick-lists and operators |
| GET/POST/PUT/DELETE | `/api/departments`, `/api/designations`, `/api/locations` | Masters |

## Not included yet
- Login and roles: "Added By" and "Modified By" use `CURRENT_USER` from `.env`
- CSV import
- Saved custom views
- File and photo uploads
