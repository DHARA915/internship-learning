import { useRef, useState, type DragEvent } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { POLICY_FILE_ACCEPT, POLICY_FILE_MAX_BYTES, POLICY_FILE_TYPES } from '../../constants/policy.constants';

interface Props {
  id: string;
  /** New file picked here (uploaded with the form). */
  file: File | null;
  onChange: (file: File | null) => void;
  /** The file already saved on the action (edit), or the one a duplicate copies. */
  saved?: { name: string; url: string } | null;
  onRemoveSaved?: () => void;
  invalid?: boolean;
}

const MB = POLICY_FILE_MAX_BYTES / 1024 / 1024;
const TYPES = [...new Set(Object.values(POLICY_FILE_TYPES))].join(', ');

/** Horilla "Choose or Drop a File Here": one attachment (PDF, Word, Excel, PNG or JPG, up to 5 MB). */
export function AttachmentDrop({ id, file, onChange, saved, onRemoveSaved, invalid }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const full = !!file || !!saved;

  const pick = (list: FileList | null) => {
    const f = list?.[0];
    if (!f) return;
    if (!POLICY_FILE_TYPES[f.type]) return setError(`Upload a ${TYPES} file`);
    if (f.size > POLICY_FILE_MAX_BYTES) return setError(`The file must be ${MB} MB or smaller`);
    setError('');
    onChange(f);
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (!full) pick(e.dataTransfer.files); };

  const chip = (name: string, url: string | null, remove: () => void) => (
    <div className="mt-2 flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs">
      <FileText className="size-3.5 shrink-0 text-muted-foreground" />
      {url ? <a href={url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-primary hover:underline">{name}</a> : <span className="min-w-0 truncate">{name}</span>}
      <button type="button" aria-label={`Remove ${name}`} onClick={remove} className="ml-auto grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
        <X className="size-3" />
      </button>
    </div>
  );

  return (
    <div>
      <button type="button" id={id} disabled={full} onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
        className={cn('flex h-[75px] w-full items-center justify-center gap-2.5 rounded-lg border-2 border-dashed px-3 text-sm text-text-body transition-colors disabled:cursor-not-allowed disabled:opacity-60',
          over ? 'border-primary bg-accent' : invalid || error ? 'border-destructive' : 'border-input hover:border-primary-line')}>
        <Upload className="size-4 shrink-0" />
        <span className="truncate">{full ? 'Remove the file to choose another' : 'Choose or Drop a File Here'}</span>
      </button>
      <input ref={input} type="file" accept={POLICY_FILE_ACCEPT} className="hidden" aria-label="Attachment"
        onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
      {file && chip(file.name, null, () => onChange(null))}
      {!file && saved && onRemoveSaved && chip(saved.name, saved.url, onRemoveSaved)}
      <p className="mt-1 text-xs text-muted-foreground">{TYPES}; one file, up to {MB} MB.</p>
    </div>
  );
}
