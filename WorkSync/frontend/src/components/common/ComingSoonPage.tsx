import { Construction } from 'lucide-react';
import { useMatches } from 'react-router';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';

/** Placeholder for menu items whose module is not built yet. */
export default function ComingSoonPage() {
  const matches = useMatches();
  const title = (matches.at(-1)?.handle as { crumb?: string } | undefined)?.crumb ?? 'Coming soon';
  useDocumentTitle(title);
  return (
    <div className="grid place-items-center rounded-md bg-card px-6 py-20 text-center shadow-card">
      <Construction className="mb-3 size-10 text-primary" />
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-1 text-xs text-muted-foreground">This page is part of a later module.</p>
    </div>
  );
}
