# WorkSync: working rules

## Naming
- Every variable, parameter, loop variable, destructured name and catch variable gets a meaningful name that says what it holds: `employeeListState` and `state`, not `s` and `st`; `dashboardWidget`, not `w`; `row`, not `r`; `queryClient`, not `qc`; `event` / `error`, not `e`; `index`, not `i`.
- Name a callback parameter after one item of the list it walks (`rows.map((row) => ...)`), and a state updater parameter `previous<State>`. Name a `useAppSelector` result after what it selects.
- Names a library or framework fixes may stay: `id`, `db`, `cn`, `z`, `s3`, `_` (unused), and import aliases (`PERMISSIONS as P`) are left as they are.
- Do not shadow an outer name; pick a clearer one instead.

## Common components (strict)
- Before writing any raw HTML element (`<button>`, `<input>`, `<select>`, `<table>` ...), look in `frontend/src/components/ui` and `frontend/src/components/common`. If a component exists for it, use it. Every button is the `Button` component (`variant`, `size`, `className`), never a bare `<button>`.
- Look at a similar screen first and reuse the component it uses (row actions, filter drawer, toolbar, dialogs, tabs, pagination, search, file drop).
- If the look you need is missing, adjust it with `className` on the common component. Changing the common component itself (a new variant, size or prop) needs the user's permission first.
