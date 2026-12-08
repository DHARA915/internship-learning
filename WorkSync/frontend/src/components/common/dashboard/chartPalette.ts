/** Chart colours (Horilla): the brand red first, then green, amber, blue, purple, cyan, pink … Same order every time, so a name keeps its colour. */
export const CHART_COLORS = [
  '#e54f38', '#22c55e', '#f59e0b', '#3b82f6', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#14b8a6', '#f97316', '#6366f1', '#a3a3a3',
] as const;

export const chartColor = (index: number) => CHART_COLORS[index % CHART_COLORS.length]!;
