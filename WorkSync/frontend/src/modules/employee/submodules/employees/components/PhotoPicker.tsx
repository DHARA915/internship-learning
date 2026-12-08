import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Camera, Trash2 } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import type { PhotoChange } from '../types/employee.types';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX = 5 * 1024 * 1024;

interface Props { current: string | null; value: PhotoChange; onChange: (change: PhotoChange) => void }

/** Horilla photo box: click to choose, preview before saving, remove. Checks type/size before upload. */
export function PhotoPicker({ current, value, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (value && 'file' in value) {
      const url = URL.createObjectURL(value.file);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreview(null);
    return undefined;
  }, [value]);

  const shown = preview ?? (value && 'remove' in value ? null : current);

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError('Upload a JPG, PNG or WebP image');
    if (file.size > MAX) return setError('Photo must be 5 MB or smaller');
    setError('');
    onChange({ file });
  };

  return (
    <div className="flex shrink-0 flex-col items-center lg:w-[140px]">
      <Button variant="bare" type="button" onClick={() => input.current?.click()} aria-label={shown ? 'Change photo' : 'Upload photo'}
        className="group relative grid h-36 w-32 place-items-center overflow-hidden rounded-xl border-2 border-dashed border-line-photo bg-surface-photo transition-colors hover:border-primary">
        {shown ? <img src={shown} alt="Employee photo" className="size-full object-cover" /> : <Avatar size="xl" alt="Employee photo" />}
        <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1 text-xxs text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Camera className="size-3" /> {shown ? 'Change' : 'Upload'}
        </span>
      </Button>
      <input ref={input} type="file" accept={TYPES.join(',')} className="hidden" aria-label="Photo file"
        onChange={(event) => { pick(event.target.files?.[0]); event.target.value = ''; }} />
      {error ? <p role="alert" className="mt-2 max-w-32 text-center text-xxs text-destructive">{error}</p>
        : <p className="mt-2 max-w-32 text-center text-xxs text-muted-foreground">Upload JPG, PNG or WebP (max 5MB)</p>}
      {shown && (
        <Button variant="link" onClick={() => onChange(current && !preview ? { remove: true } : null)}
          className="mt-1 gap-1 text-xxs text-danger-text">
          <Trash2 className="size-3" /> Remove photo
        </Button>
      )}
    </div>
  );
}
