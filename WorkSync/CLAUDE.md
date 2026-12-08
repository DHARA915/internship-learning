# WorkSync: working rules

## Naming
- In callbacks passed to array methods (`map`, `filter`, `reduce`, `find`, `some`, `every`, `forEach`, `flatMap`, `sort`), name the parameter after what it holds, never a short alias: `visible.map((dashboardWidget) => …)`, `rows.filter((row) => …)`, `scores.reduce((total, score) => …)`.
- Name a parameter after one item of the list it walks. Keep the index as `index`.
- This applies to those callbacks only. Import aliases (`PERMISSIONS as P`) and other variables keep their existing names unless asked.

## Common components (strict)
- Before writing any raw HTML element (`<button>`, `<input>`, `<select>`, `<table>` ...), look in `frontend/src/components/ui` and `frontend/src/components/common`. If a component exists for it, use it. Every button is the `Button` component (`variant`, `size`, `className`), never a bare `<button>`.
- Look at a similar screen first and reuse the component it uses (row actions, filter drawer, toolbar, dialogs, tabs, pagination, search, file drop).
- If the look you need is missing, adjust it with `className` on the common component. Changing the common component itself (a new variant, size or prop) needs the user's permission first.
