import { useRef, useState, type DragEvent } from 'react';
import { Button } from '@/components/ui/button';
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

const maxMegabytes = POLICY_FILE_MAX_BYTES / 1024 / 1024;
const TYPES = [...new Set(Object.values(POLICY_FILE_TYPES))].join(', ');

/** Horilla "Choose or Drop a File Here": one attachment (PDF, Word, Excel, PNG or JPG, up to 5 MB). */
export function AttachmentDrop({ id, file, onChange, saved, onRemoveSaved, invalid }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const full = !!file || !!saved;

  const pick = (list: FileList | null) => {
    const currentFile = list?.[0];
    if (!currentFile) return;
    if (!POLICY_FILE_TYPES[currentFile.type]) return setError(`Upload a ${TYPES} file`);
    if (currentFile.size > POLICY_FILE_MAX_BYTES) return setError(`The file must be ${maxMegabytes} MB or smaller`);
    setError('');
    onChange(currentFile);
  };
  const onDrop = (event: DragEvent) => { event.preventDefault(); setOver(false); if (!full) pick(event.dataTransfer.files); };

  const chip = (name: string, url: string | null, remove: () => void) => (
    <div className="mt-2 flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs">
      <FileText className="size-3.5 shrink-0 text-muted-foreground" />
      {url ? <a href={url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-primary hover:underline">{name}</a> : <span className="min-w-0 truncate">{name}</span>}
      <Button variant="ghost" size="iconSm" aria-label={`Remove ${name}`} onClick={remove} className="ml-auto size-5 rounded-full text-muted-foreground">
        <X className="size-3" />
      </Button>
    </div>
  );

  return (
    <div>
      <Button variant="bare" type="button" id={id} disabled={full} onClick={() => input.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
        className={cn('flex h-[75px] w-full items-center justify-center gap-2.5 rounded-lg border-2 border-dashed px-3 text-sm text-text-body transition-colors disabled:cursor-not-allowed disabled:opacity-60',
          over ? 'border-primary bg-accent' : invalid || error ? 'border-destructive' : 'border-input hover:border-primary-line')}>
        <Upload className="size-4 shrink-0" />
        <span className="truncate">{full ? 'Remove the file to choose another' : 'Choose or Drop a File Here'}</span>
      </Button>
      <input ref={input} type="file" accept={POLICY_FILE_ACCEPT} className="hidden" aria-label="Attachment"
        onChange={(event) => { pick(event.target.files); event.target.value = ''; }} />
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
      {file && chip(file.name, null, () => onChange(null))}
      {!file && saved && onRemoveSaved && chip(saved.name, saved.url, onRemoveSaved)}
      <p className="mt-1 text-xs text-muted-foreground">{TYPES}; one file, up to {maxMegabytes} MB.</p>
    </div>
  );
}
