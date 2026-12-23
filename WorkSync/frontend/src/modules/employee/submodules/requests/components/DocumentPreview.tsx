import { useEffect, useState } from 'react';
import { useDocumentFile } from '@/hooks/queries/employee/useDocumentRequests';
import type { DocumentPreviewKind, DocumentRequestItem } from '../types/documentRequest.types';

const kindOf = (mimeType: string | null): DocumentPreviewKind | null => {
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType === 'text/plain') return 'text';
  return mimeType?.startsWith('image/') ? 'image' : null;
};

/** An address in this page for a loaded file: /uploads is served with a strict CSP (no embedding), so a PDF opens from this local copy. */
function useLocalAddress(file: Blob | undefined) {
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    if (!file) return undefined;
    const created = URL.createObjectURL(file);
    setAddress(created);
    return () => { URL.revokeObjectURL(created); setAddress(undefined); };
  }, [file]);
  return address;
}

/** The file itself, inside a document's details window: images, PDFs and text show inline; other types only download. */
export function DocumentPreview({ item }: { item: DocumentRequestItem }) {
  const kind = kindOf(item.mime_type);
  const content = useDocumentFile(item.file_url, kind);
  const address = useLocalAddress(content.data?.file);
  const note = (text: string) => <p className="grid h-40 place-items-center rounded-md border border-dashed border-border text-sm text-muted-foreground">{text}</p>;
  if (!item.file_url) return note('No document uploaded yet.');
  if (!kind) return note('No preview for this file type — use Download.');
  if (content.isError) return note('The preview could not be loaded — use Download.');
  if (content.data?.text !== undefined) return <pre className="max-h-[420px] overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs whitespace-pre-wrap">{content.data.text}</pre>;
  if (address && kind === 'image') return <img src={address} alt={item.file_name ?? 'Document'} className="mx-auto max-h-[420px] rounded-md border border-border object-contain" />;
  if (address) return <iframe src={address} title={item.file_name ?? 'Document'} className="h-[420px] w-full rounded-md border border-border bg-white" />;
  return note('Loading preview…');
}
