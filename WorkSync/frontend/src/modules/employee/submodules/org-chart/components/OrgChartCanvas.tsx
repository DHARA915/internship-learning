import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TransformComponent, TransformWrapper, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import type { OrgNode, OrgSearchPath } from '../types/orgChart.types';
import { OrgChartNode } from './OrgChartNode';
import { OrgChartControls } from './OrgChartControls';

const TOP = 76;
const EDGE = 24;
const GLIDE_MS = 450;
const EASE = 'easeOutCubic';
const CLOSE_MS = 180;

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
  const anchor = useRef<{ id: number; parentId?: number; x: number; y: number } | null>(null);
  const closing = useRef(false);

  /** Top person centred at the top, at 100 % (80 % on phones); glides there when the manager or search changes. */
  const placed = useRef(false);
  const fitTop = useCallback((animate = false) => {
    const zoomApi = zoom.current;
    const wrapper = zoomApi?.instance.wrapperComponent;
    const top = zoomApi?.instance.contentComponent?.querySelector<HTMLElement>(`[data-node-id="${root.member.id}"]`);
    if (!zoomApi || !wrapper || !top) return;
    const { positionX, scale } = zoomApi.instance.transformState;
    const bounds = wrapper.getBoundingClientRect(), currentBounds = top.getBoundingClientRect();
    const centre = (currentBounds.left + currentBounds.width / 2 - bounds.left - positionX) / scale;
    const fit = bounds.width < 640 ? 0.8 : 1;
    zoomApi.setTransform(bounds.width / 2 - centre * fit, TOP * fit, fit, animate ? GLIDE_MS : 0, EASE);
  }, [root.member.id]);

  useLayoutEffect(() => {
    fitTop(placed.current); // first time: straight there
    placed.current = true;
  }, [fitTop, search]);

  // Opening / closing a branch: first keep the clicked card where it was (no jump), then glide (open: team in view; closed: manager back in view).
  useLayoutEffect(() => {
    const anchorNode = anchor.current, zoomApi = zoom.current;
    anchor.current = null;
    const element = anchorNode && zoomApi?.instance.contentComponent?.querySelector<HTMLElement>(`[data-node-id="${anchorNode.id}"]`);
    const wrapper = zoomApi?.instance.wrapperComponent;
    if (!anchorNode || !zoomApi || !element || !wrapper) return;
    const { positionX, positionY, scale } = zoomApi.instance.transformState;
    const bounds = element.getBoundingClientRect();
    const keepX = positionX - (bounds.left - anchorNode.x), keepY = positionY - (bounds.top - anchorNode.y);
    const team = element.nextElementSibling as HTMLElement | null;
    const currentBounds = wrapper.getBoundingClientRect(), boundsItem = team?.getBoundingClientRect(); // measure before moving (setTransform is synchronous)
    zoomApi.setTransform(keepX, keepY, scale, 0);
    // Two frames later: the library's resize check (the team just changed the chart's size) cancels any animation started before it.
    const glide = (deltaX: number, deltaY: number) => {
      if (deltaX || deltaY) requestAnimationFrame(() => requestAnimationFrame(() => zoomApi.setTransform(keepX + deltaX, keepY + deltaY, scale, GLIDE_MS, EASE)));
    };
    if (!boundsItem) {
      // Closed: glide up so the level above (the manager) is back in view, keeping the clicked card on screen.
      if (anchorNode.parentId === undefined) return fitTop(true);
      const boundsEntry = zoomApi.instance.contentComponent?.querySelector<HTMLElement>(`[data-node-id="${anchorNode.parentId}"]`)?.getBoundingClientRect();
      const shiftY = keepY - positionY, shiftX = keepX - positionX;
      let deltaX = 0, deltaY = 0;
      if (anchorNode.x < currentBounds.left + EDGE || anchorNode.x + bounds.width > currentBounds.right - EDGE) deltaX = currentBounds.left + currentBounds.width / 2 - (anchorNode.x + bounds.width / 2);
      if (boundsEntry && boundsEntry.top + shiftY < currentBounds.top + EDGE) deltaY = currentBounds.top + EDGE - (boundsEntry.top + shiftY);
      if (boundsEntry && !deltaX && (boundsEntry.left + shiftX < currentBounds.left || boundsEntry.right + shiftX > currentBounds.right)) deltaX = Math.max(-(anchorNode.x - currentBounds.left - EDGE), Math.min(currentBounds.right - EDGE - anchorNode.x - bounds.width, currentBounds.left + currentBounds.width / 2 - (boundsEntry.left + shiftX + boundsEntry.width / 2)));
      return glide(deltaX, deltaY);
    }
    const value = { left: boundsItem.left + keepX - positionX, right: boundsItem.right + keepX - positionX, bottom: boundsItem.bottom + keepY - positionY };
    const card = { top: anchorNode.y, centre: anchorNode.x + bounds.width / 2 };
    let currentDeltaX = 0, currentDeltaY = 0;
    if (value.right - value.left > currentBounds.width - 2 * EDGE) currentDeltaX = currentBounds.left + currentBounds.width / 2 - card.centre;
    else if (value.left < currentBounds.left + EDGE) currentDeltaX = currentBounds.left + EDGE - value.left;
    else if (value.right > currentBounds.right - EDGE) currentDeltaX = currentBounds.right - EDGE - value.right;
    if (value.bottom > currentBounds.bottom - EDGE) currentDeltaY = Math.max(currentBounds.top + EDGE - card.top, currentBounds.bottom - EDGE - value.bottom);
    glide(currentDeltaX, currentDeltaY);
  }, [expanded, fitTop]);

  useEffect(() => {
    const onResize = () => fitTop();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitTop]);

  const onToggle = (node: OrgNode, depth: number, element: HTMLElement) => {
    if (closing.current) return;
    const id = node.member.id;
    const commit = () => {
      const bounds = element.getBoundingClientRect();
      anchor.current = { id, parentId: depth > 0 ? expanded[depth - 1] : undefined, x: bounds.left, y: bounds.top };
      setExpanded((path) => (path[depth] === id ? path.slice(0, depth) : [...path.slice(0, depth), id]));
    };
    const team = element.nextElementSibling as HTMLElement | null;
    if (expanded[depth] !== id || !team) return commit();
    // Closing: the team folds up first (reverse of opening), then it is removed and the view glides back.
    closing.current = true;
    team.classList.add('org-team-closing');
    window.setTimeout(() => { closing.current = false; commit(); }, CLOSE_MS);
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
