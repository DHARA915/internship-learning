import { useRef, useState, type DragEvent } from 'react';
import { Button } from '@/components/ui/button';
import { FileText, Upload, X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** A file already saved on the server. */
export interface SavedFile { id: number; name: string; url: string }

interface Props {
  id: string;
  /** New files picked here (uploaded by the caller on save). */
  files: File[];
  onChange: (files: File[]) => void;
  /** Files already saved, with a remove button when `onRemoveSaved` is given. */
  saved?: SavedFile[];
  onRemoveSaved?: (file: SavedFile) => void;
  /** MIME type → label, e.g. { 'application/pdf': 'PDF' }. */
  types: Record<string, string>;
  accept: string;
  maxBytes: number;
  /** Total files allowed (saved + new). */
  maxFiles: number;
  invalid?: boolean;
  disabled?: boolean;
}

const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${Number((bytes / 1024 / 1024).toFixed(1))} MB`);

/** Horilla "Choose or Drop Files Here": several files, checked for type, size and count before they are added. */
export function FileDrop({ id, files, onChange, saved = [], onRemoveSaved, types, accept, maxBytes, maxFiles, invalid, disabled }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const room = maxFiles - saved.length - files.length;
  const typeList = [...new Set(Object.values(types))].join(', ');

  const add = (list: FileList | null) => {
    const picked = [...(list ?? [])];
    if (!picked.length) return;
    if (picked.some((file) => !types[file.type])) return setError(`Upload ${typeList} files only`);
    if (picked.some((file) => file.size > maxBytes)) return setError(`Each file must be ${size(maxBytes)} or smaller`);
    if (picked.length > room) return setError(`You can attach at most ${maxFiles} files`);
    setError('');
    onChange([...files, ...picked]);
  };
  const onDrop = (event: DragEvent) => { event.preventDefault(); setOver(false); if (!disabled) add(event.dataTransfer.files); };
  const row = (key: string, name: string, onRemove?: () => void, href?: string, note?: string) => (
    <li key={key} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs">
      <FileText className="size-3.5 shrink-0 text-muted-foreground" />
      {href ? <a href={href} target="_blank" rel="noreferrer" download={name} className="min-w-0 truncate text-primary hover:underline">{name}</a>
        : <span className="min-w-0 truncate">{name}</span>}
      {note && <span className="shrink-0 text-muted-foreground">{note}</span>}
      {onRemove && !disabled && (
        <Button variant="ghost" size="iconSm" aria-label={`Remove ${name}`} onClick={onRemove}
          className="ml-auto size-5 rounded-full text-muted-foreground">
          <X className="size-3" />
        </Button>
      )}
    </li>
  );

  return (
    <div>
      <Button variant="bare" type="button" id={id} disabled={disabled || room <= 0} onClick={() => input.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
        className={cn('flex h-[75px] w-full items-center justify-center gap-2.5 rounded-lg border-2 border-dashed px-3 text-sm text-text-body transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:w-[360px]',
          over ? 'border-primary bg-accent' : invalid || error ? 'border-destructive' : 'border-input hover:border-primary-line')}>
        <Upload className="size-4 shrink-0" />
        <span className="truncate">{room > 0 ? 'Choose or Drop Files Here' : `${maxFiles} files attached (the most allowed)`}</span>
      </Button>
      <input ref={input} type="file" multiple accept={accept} className="hidden" aria-label="Attachments"
        onChange={(event) => { add(event.target.files); event.target.value = ''; }} />
      <p className="mt-1 text-xs text-muted-foreground">{typeList}; up to {maxFiles} files, {size(maxBytes)} each.</p>
      {(saved.length > 0 || files.length > 0) && (
        <ul className="mt-2 space-y-1">
          {saved.map((savedFile) => row(`s${savedFile.id}`, savedFile.name, onRemoveSaved && (() => onRemoveSaved(savedFile)), savedFile.url))}
          {files.map((file, index) => row(`n${index}`, file.name, () => onChange(files.filter((_, currentIndex) => currentIndex !== index)), undefined, `${size(file.size)} · uploads on save`))}
        </ul>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
