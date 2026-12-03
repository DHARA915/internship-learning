import type { ReactNode } from 'react';
import { useControls } from 'react-zoom-pan-pinch';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ZoomIn, ZoomOut } from 'lucide-react';

const STEP = 120;
const pad = 'grid place-items-center text-white/85 transition-colors hover:text-white';

/** Horilla's dark zoom buttons + arrow pad (top right of the chart). */
export function OrgChartControls() {
  const { zoomIn, zoomOut, setTransform, instance } = useControls();
  const move = (dx: number, dy: number) => {
    const { positionX, positionY, scale } = instance.transformState;
    setTransform(positionX + dx, positionY + dy, scale, 200);
  };
  const zoomBtn = (label: string, icon: ReactNode, onClick: () => void) => (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className="grid size-[34px] place-items-center rounded-[9px] border border-chart-control-line bg-chart-control text-white hover:opacity-90">{icon}</button>
  );
  return (
    <div className="absolute top-4 right-4 z-10 flex flex-col items-center gap-2">
      {zoomBtn('Zoom in', <ZoomIn className="size-4" />, () => zoomIn(0.2))}
      {zoomBtn('Zoom out', <ZoomOut className="size-4" />, () => zoomOut(0.2))}
      <div role="group" aria-label="Move chart" className="grid size-[76px] grid-cols-3 grid-rows-3 rounded-xl border border-chart-control-line bg-chart-control">
        <button type="button" aria-label="Move up" onClick={() => move(0, -STEP)} className={`${pad} col-start-2`}><ChevronUp className="size-4" /></button>
        <button type="button" aria-label="Move left" onClick={() => move(-STEP, 0)} className={`${pad} col-start-1 row-start-2`}><ChevronLeft className="size-4" /></button>
        <button type="button" aria-label="Move right" onClick={() => move(STEP, 0)} className={`${pad} col-start-3 row-start-2`}><ChevronRight className="size-4" /></button>
        <button type="button" aria-label="Move down" onClick={() => move(0, STEP)} className={`${pad} col-start-2 row-start-3`}><ChevronDown className="size-4" /></button>
      </div>
    </div>
  );
}
