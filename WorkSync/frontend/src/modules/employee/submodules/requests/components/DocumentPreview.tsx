import { useEffect, useState } from 'react';
import type { DocumentRequestItem } from '../types/documentRequest.types';

/** Loads the file into the page: /uploads is served with a strict CSP (no embedding), so PDFs open from a local copy. */
function useLocalCopy(url: string | null, kind: 'pdf' | 'text' | null) {
  const [state, setState] = useState<{ url: string | null; src?: string; text?: string; failed?: boolean }>({ url: null });
  useEffect(() => {
    if (!url || !kind) return undefined;
    let objectUrl: string | undefined;
    let live = true;
    fetch(url, { credentials: 'include' })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(String(response.status)))))
      .then(async (blob) => {
        if (!live) return;
        if (kind === 'text') setState({ url, text: (await blob.text()).slice(0, 20000) });
        else { objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' })); setState({ url, src: objectUrl }); }
      })
      .catch(() => live && setState({ url, failed: true }));
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [url, kind]);
  return state.url === url ? state : { url };
}

/** The file itself, inside a document's details window: images, PDFs and text show inline; other types only download. */
export function DocumentPreview({ item }: { item: DocumentRequestItem }) {
  const kind = item.mime_type === 'application/pdf' ? 'pdf' : item.mime_type === 'text/plain' ? 'text' : null;
  const copy = useLocalCopy(item.file_url, kind);
  const note = (text: string) => <p className="grid h-40 place-items-center rounded-md border border-dashed border-border text-sm text-muted-foreground">{text}</p>;
  if (!item.file_url) return note('No document uploaded yet.');
  if (item.mime_type?.startsWith('image/')) return <img src={item.file_url} alt={item.file_name ?? 'Document'} className="mx-auto max-h-[420px] rounded-md border border-border object-contain" />;
  if (!kind) return note('No preview for this file type — use Download.');
  if (copy.failed) return note('The preview could not be loaded — use Download.');
  if (copy.text !== undefined) return <pre className="max-h-[420px] overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs whitespace-pre-wrap">{copy.text}</pre>;
  if (copy.src) return <iframe src={copy.src} title={item.file_name ?? 'Document'} className="h-[420px] w-full rounded-md border border-border bg-white" />;
  return note('Loading preview…');
}

