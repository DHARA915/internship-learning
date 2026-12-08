/** What a chart shows when there is nothing to draw. */
export function NoData({ text = 'No data to show', height = 220 }: { text?: string; height?: number }) {
  return <div className="grid place-items-center text-sm text-text-soft" style={{ height }}>{text}</div>;
}
