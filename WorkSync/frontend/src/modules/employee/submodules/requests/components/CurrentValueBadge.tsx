import type { LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';

interface Props {
  icon: LucideIcon;
  /** e.g. "Your shift". */
  label: string;
  value: string | null;
  /** A temporary change: its last day and what comes after it. */
  till: string | null;
  backTo: string | null;
  /** Tooltip, e.g. "Your current shift" / "A temporary shift change is running". */
  title: string;
  temporaryTitle: string;
}

/** "Your shift: Night Shift" next to a Requests panel title; during a temporary change: "… · till 13 Dec, then Night Shift". */
export function CurrentValueBadge({ icon: Icon, label, value, till, backTo, title, temporaryTitle }: Props) {
  const temporary = till ? ` · till ${formatDate(till)}${backTo ? `, then ${backTo}` : ''}` : '';
  return (
    <Badge tone="primary" className="py-1" title={temporary ? temporaryTitle : title}>
      <Icon className="size-3.5" /> {label}: {value ?? 'Not assigned'}{temporary}
    </Badge>
  );
}
