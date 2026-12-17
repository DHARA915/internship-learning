import { useState } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { Equal, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { FormField } from '@/components/common/form-field';

import { applyLayout, type DashboardLayout, type DashboardWidget } from './dashboardLayout';

function Row({ widget, shown, onToggle }: { widget: DashboardWidget; shown: boolean; onToggle: (enabled: boolean) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.key });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-3 text-sm ${isDragging ? 'z-10 shadow-md' : ''}`}>
      <Button variant="bare" type="button" aria-label={`Move ${widget.label}`} className="cursor-grab text-text-soft touch-none" {...attributes} {...listeners}><Equal className="size-4" /></Button>
      <span className="flex-1">{widget.label}</span>
      <FormField type="switch" name="show-widget" aria-label={`Show ${widget.label}`} value={shown} onChange={onToggle} />
    </li>
  );
}

interface Props {
  title?: string;
  /** Heading above the list ("Charts"). */
  group?: string;
  widgets: DashboardWidget[];
  layout: DashboardLayout | undefined;
  onChange: (layout: DashboardLayout) => void;
}

/** "Customize" button and the drawer (Horilla): switch each widget on or off and drag them into order; saved right away. Reset restores the defaults. */
export function CustomizeDashboard({ title = 'Customize Dashboard', group = 'Charts', widgets, layout, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const { ordered } = applyLayout(widgets, layout);
  const hidden = layout?.hidden ?? [];
  const keys = ordered.map((dashboardWidget) => dashboardWidget.key);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onChange({ order: arrayMove(keys, keys.indexOf(String(active.id)), keys.indexOf(String(over.id))), hidden });
  };
  const toggle = (key: string, enabled: boolean) => onChange({ order: keys, hidden: enabled ? hidden.filter((currentHidden) => currentHidden !== key) : [...new Set([...hidden, key])] });

  return (
    <>
      <Button onClick={() => setOpen(true)}><SlidersHorizontal className="size-4" /> Customize</Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title={title} footer={<><Button variant="ghost" onClick={() => onChange({ order: widgets.map((widget) => widget.key), hidden: [] })}>Reset</Button><Button onClick={() => setOpen(false)}>Save</Button></>}>
          <div className="px-5 pb-5">
            <p className="mt-2 mb-3 text-[11px] font-semibold tracking-wider text-text-soft uppercase">{group}</p>
            <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={onDragEnd}>
              <SortableContext items={keys} strategy={verticalListSortingStrategy}>
                <ul className="flex flex-col gap-2">{ordered.map((dashboardWidget) => <Row key={dashboardWidget.key} widget={dashboardWidget} shown={!hidden.includes(dashboardWidget.key)} onToggle={(value) => toggle(dashboardWidget.key, value)} />)}</ul>
              </SortableContext>
            </DndContext>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
