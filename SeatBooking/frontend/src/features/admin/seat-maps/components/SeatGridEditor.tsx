import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Eraser } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CATEGORY_BY_VALUE, SEAT_CATEGORIES } from '../categories';
import { labelGrid, type Grid } from '../layout';
import type { SeatCategory } from '../types';

/** The brush: a seat category, or "aisle" which removes seats. */
export type Tool = SeatCategory | 'aisle';

interface SeatGridEditorProps {
  grid: Grid;
  onChange: (grid: Grid) => void;
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  stageLabel: string;
  disabled?: boolean;
}

const TOOLS: { value: Tool; label: string; swatch: string }[] = [
  ...SEAT_CATEGORIES.map((c) => ({ value: c.value as Tool, label: c.label, swatch: c.className })),
  { value: 'aisle', label: 'Aisle / erase', swatch: 'border-dashed border-line-strong bg-card text-muted-foreground' },
];

const cellKey = (r: number, c: number) => `${r}:${c}`;

/**
 * Seat layout editor.
 *  - pick a tool, then click or drag over cells to paint (mouse, pen and touch)
 *  - starting a drag on a cell that already has the tool's category erases instead (toggle)
 *  - click a row letter to fill / clear the whole row
 *  - keyboard: Tab to a cell, Enter/Space toggles it, arrow keys move
 */
export function SeatGridEditor({ grid, onChange, tool, onToolChange, stageLabel, disabled }: SeatGridEditorProps) {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const { rowLabels, numbers } = useMemo(() => labelGrid(grid), [grid]);

  // current drag: what it paints, and the latest grid (pointer events fire faster than re-renders)
  const stroke = useRef<{ value: SeatCategory | null; grid: Grid } | null>(null);
  const [painting, setPainting] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  // finish a stroke wherever the pointer is released
  useEffect(() => {
    const end = () => { stroke.current = null; setPainting(false); };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => { window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
  }, []);

  const paint = (r: number, c: number, value: SeatCategory | null, base: Grid): Grid => {
    if (base[r]?.[c] === value) return base;
    const next = base.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? value : cell)) : row));
    onChange(next);
    return next;
  };

  /** toggle: painting a cell that already has this category turns it into an aisle */
  const valueFor = (r: number, c: number): SeatCategory | null => (tool === 'aisle' || grid[r]?.[c] === tool ? null : tool);

  const cellFromPoint = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]');
    if (!el || !gridRef.current?.contains(el)) return null;
    const [r, c] = el.dataset.cell!.split(':').map(Number);
    return { r: r!, c: c! };
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    const cell = cellFromPoint(e.clientX, e.clientY);
    if (!cell) return;
    e.preventDefault(); // no text selection while dragging
    const value = valueFor(cell.r, cell.c);
    stroke.current = { value, grid: paint(cell.r, cell.c, value, grid) };
    setPainting(true);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!stroke.current) return;
    // elementFromPoint (not pointerenter) so touch drags work too
    const cell = cellFromPoint(e.clientX, e.clientY);
    if (cell) stroke.current.grid = paint(cell.r, cell.c, stroke.current.value, stroke.current.grid);
  };

  const fillRow = (r: number) => {
    const value: SeatCategory | null = tool === 'aisle' || grid[r]!.every((cell) => cell === tool) ? null : tool;
    onChange(grid.map((row, i) => (i === r ? row.map(() => value) : row)));
  };

  const onCellKeyDown = (e: KeyboardEvent<HTMLButtonElement>, r: number, c: number) => {
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      const nr = Math.min(rows - 1, Math.max(0, r + move[0]));
      const nc = Math.min(cols - 1, Math.max(0, c + move[1]));
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-cell="${cellKey(nr, nc)}"]`)?.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      paint(r, c, valueFor(r, c), grid);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Tool palette */}
      <div role="radiogroup" aria-label="Paint with" className="flex flex-wrap gap-2">
        {TOOLS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={tool === t.value}
            disabled={disabled}
            onClick={() => onToolChange(t.value)}
            className={cn(
              'inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
              tool === t.value ? 'border-brand bg-brand-soft text-brand ring-2 ring-brand/20' : 'border-line-strong bg-card text-foreground hover:bg-tertiary',
            )}
          >
            {t.value === 'aisle'
              ? <Eraser className="size-4" />
              : <span className={cn('size-4 rounded border', t.swatch)} aria-hidden />}
            {t.label}
          </button>
        ))}
      </div>

      {/* Grid (scrolls sideways inside the card on small screens) */}
      <div className="overflow-x-auto rounded-xl border border-line bg-tertiary/60 p-4 tablet:p-6">
        <div className="mx-auto w-max">
          {/* Stage / screen */}
          <div className="mb-6 ml-9 flex flex-col items-center gap-1.5" aria-hidden>
            <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-brand/20 via-brand to-brand/20" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{stageLabel || 'Screen'}</span>
          </div>

          <div
            ref={gridRef}
            role="grid"
            aria-label={`Seat layout, ${rows} rows by ${cols} columns`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            className={cn('flex select-none flex-col gap-1 touch-none', painting && 'cursor-crosshair')}
          >
            {grid.map((cells, r) => (
              <div key={r} role="row" className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => fillRow(r)}
                  title={tool === 'aisle' ? 'Clear this row' : `Fill this row with ${CATEGORY_BY_VALUE[tool].label}`}
                  aria-label={`Row ${rowLabels[r] ?? r + 1}: ${tool === 'aisle' ? 'clear row' : `fill with ${CATEGORY_BY_VALUE[tool].label}`}`}
                  className="mr-1 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-xs font-bold text-muted-foreground hover:bg-card hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {rowLabels[r] ?? '·'}
                </button>
                {cells.map((cat, c) => {
                  const n = numbers.get(cellKey(r, c));
                  const label = cat ? `${rowLabels[r]}${n}, ${CATEGORY_BY_VALUE[cat].label}` : `Row ${r + 1}, column ${c + 1}, aisle`;
                  return (
                    <button
                      key={c}
                      type="button"
                      role="gridcell"
                      data-cell={cellKey(r, c)}
                      disabled={disabled}
                      aria-label={label}
                      title={label}
                      // keyboard only: mouse/touch are handled by the pointer handlers on the grid
                      onKeyDown={(e) => onCellKeyDown(e, r, c)}
                      onClick={(e) => e.preventDefault()}
                      className={cn(
                        'flex size-7 shrink-0 items-center justify-center rounded-t-lg rounded-b-sm border text-[10px] font-semibold tabular-nums transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                        cat ? CATEGORY_BY_VALUE[cat].className : 'border-dashed border-line-strong/70 bg-transparent hover:bg-card',
                        !disabled && 'cursor-pointer',
                      )}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
