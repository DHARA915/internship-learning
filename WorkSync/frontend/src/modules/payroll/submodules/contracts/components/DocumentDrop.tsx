import { useRef, useState, type DragEvent } from 'react';
import { Button } from '@/components/ui/button';
import { FileText, Upload, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { DocumentChange } from '../types/contract.types';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp';
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

interface Props { id: string; current: string | null; value: DocumentChange; onChange: (item: DocumentChange) => void }

/** Horilla "Choose or Drop a File Here" box; shows the saved document with View / Remove. */
export function DocumentDrop({ id, current, value, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const pending = value && 'file' in value ? value.file : null;
  const saved = value && 'remove' in value ? null : current;

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError('Upload a PDF, JPG, PNG or WebP file');
    if (file.size > MAX_BYTES) return setError('Document must be 10 MB or smaller');
    setError('');
    onChange({ file });
  };
  const onDrop = (event: DragEvent) => { event.preventDefault(); setOver(false); pick(event.dataTransfer.files[0]); };

  return (
    <div>
      <Button variant="bare" type="button" id={id} onClick={() => input.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
        className={cn('flex h-[75px] w-full items-center justify-center gap-2.5 rounded-lg border-2 border-dashed px-3 text-sm text-text-body transition-colors',
          over ? 'border-primary bg-accent' : 'border-input hover:border-primary-line')}>
        <Upload className="size-4 shrink-0" />
        <span className="truncate">{pending ? pending.name : 'Choose or Drop a File Here'}</span>
      </Button>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" aria-label="Contract document"
        onChange={(event) => { pick(event.target.files?.[0]); event.target.value = ''; }} />
      {(pending || saved) && (
        <div className="mt-1.5 flex items-center gap-2 text-xs">
          <FileText className="size-3.5 text-muted-foreground" />
          {pending ? <span className="text-muted-foreground">Will be uploaded on save</span>
            : <a href={saved!} target="_blank" rel="noreferrer" className="text-primary hover:underline">View document</a>}
          <Button variant="ghost" size="iconSm" aria-label="Remove document" onClick={() => onChange(pending ? null : { remove: true })}
            className="ml-auto size-5 rounded-full text-muted-foreground">
            <X className="size-3" />
          </Button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
