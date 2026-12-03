import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TransformComponent, TransformWrapper, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import type { OrgNode, OrgSearchPath } from '../types/orgChart.types';
import { OrgChartNode } from './OrgChartNode';
import { OrgChartControls } from './OrgChartControls';

const TOP = 76;
const EDGE = 24;
const GLIDE_MS = 450;
const EASE = 'easeOutCubic';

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

  /** Top person centred at the top, at 100 % (80 % on phones); glides there when the manager or search changes. */
  const placed = useRef(false);
  const fitTop = useCallback((animate = false) => {
    const z = zoom.current;
    const wrapper = z?.instance.wrapperComponent;
    const top = z?.instance.contentComponent?.querySelector<HTMLElement>(`[data-node-id="${root.member.id}"]`);
    if (!z || !wrapper || !top) return;
    const { positionX, scale } = z.instance.transformState;
    const w = wrapper.getBoundingClientRect(), r = top.getBoundingClientRect();
    const centre = (r.left + r.width / 2 - w.left - positionX) / scale;
    const fit = w.width < 640 ? 0.8 : 1;
    z.setTransform(w.width / 2 - centre * fit, TOP * fit, fit, animate ? GLIDE_MS : 0, EASE);
  }, [root.member.id]);

  useLayoutEffect(() => {
    fitTop(placed.current); // first time: straight there
    placed.current = true;
  }, [fitTop, search]);

  // Opening / closing a branch: first keep the clicked card where it was (no jump), then glide so the new team is in view.
  useLayoutEffect(() => {
    const a = anchor.current, z = zoom.current;
    anchor.current = null;
    const el = a && z?.instance.contentComponent?.querySelector<HTMLElement>(`[data-node-id="${a.id}"]`);
    const wrapper = z?.instance.wrapperComponent;
    if (!a || !z || !el || !wrapper) return;
    const { positionX, positionY, scale } = z.instance.transformState;
    const r = el.getBoundingClientRect();
    const keepX = positionX - (r.left - a.x), keepY = positionY - (r.top - a.y);
    const team = el.nextElementSibling as HTMLElement | null;
    const W = wrapper.getBoundingClientRect(), T = team?.getBoundingClientRect(); // measure before moving (setTransform is synchronous)
    z.setTransform(keepX, keepY, scale, 0);
    if (!T) return; // closed
    const t = { left: T.left + keepX - positionX, right: T.right + keepX - positionX, bottom: T.bottom + keepY - positionY };
    const card = { top: a.y, centre: a.x + r.width / 2 };
    let dx = 0, dy = 0;
    if (t.right - t.left > W.width - 2 * EDGE) dx = W.left + W.width / 2 - card.centre;
    else if (t.left < W.left + EDGE) dx = W.left + EDGE - t.left;
    else if (t.right > W.right - EDGE) dx = W.right - EDGE - t.right;
    if (t.bottom > W.bottom - EDGE) dy = Math.max(W.top + EDGE - card.top, W.bottom - EDGE - t.bottom);
    // Two frames later: the library's resize check (the team just changed the chart's size) cancels any animation started before it.
    if (dx || dy) requestAnimationFrame(() => requestAnimationFrame(() => z.setTransform(keepX + dx, keepY + dy, scale, GLIDE_MS, EASE)));
  }, [expanded]);

  useEffect(() => {
    const onResize = () => fitTop();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitTop]);

  const onToggle = (node: OrgNode, depth: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    anchor.current = { id: node.member.id, x: r.left, y: r.top };
    setExpanded((path) => (path[depth] === node.member.id ? path.slice(0, depth) : [...path.slice(0, depth), node.member.id]));
  };

  return (
    <div className="relative h-[calc(100dvh-230px)] min-h-[420px] overflow-hidden rounded-[14px] border border-chart-canvas-line bg-chart-canvas bg-[radial-gradient(circle,var(--chart-dot)_1px,transparent_1px)] bg-[length:24px_24px]">
      <TransformWrapper ref={zoom} minScale={0.2} maxScale={2.5} limitToBounds={false} initialScale={1} wheel={{ step: 0.08 }} doubleClick={{ disabled: true }}
        panning={{ excluded: ['button'] }} alignmentAnimation={{ disabled: true }}>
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
