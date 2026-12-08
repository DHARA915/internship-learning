# WorkSync: working rules

## Naming
- In callbacks passed to array methods (`map`, `filter`, `reduce`, `find`, `some`, `every`, `forEach`, `flatMap`, `sort`), name the parameter after what it holds, never a short alias: `visible.map((dashboardWidget) => …)`, `rows.filter((row) => …)`, `scores.reduce((total, score) => …)`.
- Name a parameter after one item of the list it walks. Keep the index as `index`.
- This applies to those callbacks only. Import aliases (`PERMISSIONS as P`) and other variables keep their existing names unless asked.
