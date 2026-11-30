import { useState } from 'react';
import { Building2 } from 'lucide-react';

/** Venue picture, or an icon tile when there is no image / it fails to load. */
export function VenueThumb({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (url && !failed) {
    return <img src={url} alt={name} onError={() => setFailed(true)} className="h-11 w-14 shrink-0 rounded-lg object-cover" />;
  }
  return (
    <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand" aria-hidden="true">
      <Building2 className="size-5" />
    </div>
  );
}
