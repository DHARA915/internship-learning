import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Avatar } from '@/components/ui/avatar';

interface Props {
  title: string;
  detail?: string;
  /** Right side: a date, a count, a badge. */
  right: ReactNode;
  /** Shows a picture in front (null = the grey silhouette); leave out for a row that is not a person. */
  photo?: string | null;
  to?: string;
}

/** One line of a list card: what it is, a line of detail and a value on the right. */
export function ListRow({ title, detail, right, photo, to: linkTo }: Props) {
  const body = (
    <>
      {photo !== undefined && <Avatar size="sm" src={photo} alt="" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-foreground">{title}</span>
        {detail && <span className="block truncate text-xs text-text-soft">{detail}</span>}
      </span>
      <span className="shrink-0 text-xs text-text-soft tabular-nums">{right}</span>
    </>
  );
  const row = 'flex items-center gap-3 px-5 py-2.5 text-sm';
  return <li>{linkTo ? <Link to={linkTo} className={`${row} hover:bg-muted/50`}>{body}</Link> : <div className={row}>{body}</div>}</li>;
}
