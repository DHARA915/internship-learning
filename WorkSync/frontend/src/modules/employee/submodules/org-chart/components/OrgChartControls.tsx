import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useControls } from 'react-zoom-pan-pinch';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ZoomIn, ZoomOut } from 'lucide-react';

const STEP = 120;
const pad = 'size-auto rounded-none border-0 text-white/85 hover:bg-transparent hover:text-white';

/** Horilla's dark zoom buttons + arrow pad (top right of the chart). */
export function OrgChartControls() {
  const { zoomIn, zoomOut, setTransform, instance } = useControls();
  const move = (deltaX: number, deltaY: number) => {
    const { positionX, positionY, scale } = instance.transformState;
    setTransform(positionX + deltaX, positionY + deltaY, scale, 200);
  };
  const zoomBtn = (label: string, icon: ReactNode, onClick: () => void) => (
    <Button size="icon" aria-label={label} title={label} onClick={onClick}
      className="size-[34px] rounded-[9px] border-chart-control-line bg-chart-control text-white hover:bg-chart-control hover:opacity-90">{icon}</Button>
  );
  return (
    <div className="absolute top-4 right-4 z-10 flex flex-col items-center gap-2">
      {zoomBtn('Zoom in', <ZoomIn className="size-4" />, () => zoomIn(0.2))}
      {zoomBtn('Zoom out', <ZoomOut className="size-4" />, () => zoomOut(0.2))}
      <div role="group" aria-label="Move chart" className="grid size-[76px] grid-cols-3 grid-rows-3 rounded-xl border border-chart-control-line bg-chart-control">
        <Button variant="ghost" size="icon" aria-label="Move up" onClick={() => move(0, -STEP)} className={`${pad} col-start-2`}><ChevronUp className="size-4" /></Button>
        <Button variant="ghost" size="icon" aria-label="Move left" onClick={() => move(-STEP, 0)} className={`${pad} col-start-1 row-start-2`}><ChevronLeft className="size-4" /></Button>
        <Button variant="ghost" size="icon" aria-label="Move right" onClick={() => move(STEP, 0)} className={`${pad} col-start-3 row-start-2`}><ChevronRight className="size-4" /></Button>
        <Button variant="ghost" size="icon" aria-label="Move down" onClick={() => move(0, STEP)} className={`${pad} col-start-2 row-start-3`}><ChevronDown className="size-4" /></Button>
      </div>
    </div>
  );
}
