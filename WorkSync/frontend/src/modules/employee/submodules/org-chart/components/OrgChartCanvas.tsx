import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TransformComponent, TransformWrapper, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import type { OrgNode, OrgSearchPath } from '../types/orgChart.types';
import { OrgChartNode } from './OrgChartNode';
import { OrgChartControls } from './OrgChartControls';

const TOP = 76;

interface Props {
  root: OrgNode;
  search: OrgSearchPath | null;
  /** Shown over the chart (e.g. "No employee found"). */
  notice?: string;
}

/** Dotted canvas with the tree: drag to move, wheel / pinch / buttons to zoom. Opening a branch keeps the clicked card in place. */
export function OrgChartCanvas({ root, search, notice }: Props) {
  const zoom = useRef<ReactZoomPanPinchRef>(null);
  const [expanded, setExpanded] = useState<number[]>([root.member.id]);
  const anchor = useRef<{ id: number; x: number; y: number } | null>(null);

  /** Top person centred at the top, at 100 % (80 % on phones). */
  const fitTop = useCallback(() => {
    const z = zoom.current;
    const wrapper = z?.instance.wrapperComponent;
    const top = z?.instance.contentComponent?.querySelector<HTMLElement>(`[data-node-id="${root.member.id}"]`);
    if (!z || !wrapper || !top) return;
    const { positionX, scale } = z.instance.transformState;
    const w = wrapper.getBoundingClientRect(), r = top.getBoundingClientRect();
    const centre = (r.left + r.width / 2 - w.left - positionX) / scale;
    const fit = w.width < 640 ? 0.8 : 1;
    z.setTransform(w.width / 2 - centre * fit, TOP * fit, fit, 0);
  }, [root.member.id]);

  useLayoutEffect(fitTop, [fitTop, search]);

  // Keep the card that was clicked at the same spot on screen while its branch opens / closes.
  useLayoutEffect(() => {
    const a = anchor.current, z = zoom.current;
    anchor.current = null;
    const el = a && z?.instance.contentComponent?.querySelector<HTMLElement>(`[data-node-id="${a.id}"]`);
    if (!a || !z || !el) return;
    const r = el.getBoundingClientRect();
    const { positionX, positionY, scale } = z.instance.transformState;
    z.setTransform(positionX - (r.left - a.x), positionY - (r.top - a.y), scale, 0);
  }, [expanded]);

  useEffect(() => { window.addEventListener('resize', fitTop); return () => window.removeEventListener('resize', fitTop); }, [fitTop]);

  const onToggle = (node: OrgNode, depth: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    anchor.current = { id: node.member.id, x: r.left, y: r.top };
    setExpanded((path) => (path[depth] === node.member.id ? path.slice(0, depth) : [...path.slice(0, depth), node.member.id]));
  };

  return (
    <div className="relative h-[calc(100dvh-230px)] min-h-[420px] overflow-hidden rounded-[14px] border border-chart-canvas-line bg-chart-canvas bg-[radial-gradient(circle,var(--chart-dot)_1px,transparent_1px)] bg-[length:24px_24px]">
      <TransformWrapper ref={zoom} minScale={0.2} maxScale={2.5} limitToBounds={false} initialScale={1} wheel={{ step: 0.08 }} doubleClick={{ disabled: true }}
        panning={{ excluded: ['button'] }}>
        <OrgChartControls />
        <TransformComponent wrapperClass="!size-full cursor-grab active:cursor-grabbing" contentClass="!w-max pb-10">
          <ul className="flex"><li className="flex flex-col items-center px-3.5">
            <OrgChartNode node={root} depth={0} expanded={expanded} search={search} onToggle={onToggle} />
          </li></ul>
        </TransformComponent>
      </TransformWrapper>
      {notice && <p role="status" className="absolute top-4 left-4 rounded-md bg-card px-3 py-2 text-xs text-muted-foreground shadow-card">{notice}</p>}
    </div>
  );
}
