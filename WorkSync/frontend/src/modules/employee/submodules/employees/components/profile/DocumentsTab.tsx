import { useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Check, Download, FileText, FolderOpen, ImageIcon, LoaderCircle, Plus, Trash2, Upload } from 'lucide-react';
import { ApiError } from '@/services/http/apiError';
import { formatDateTime } from '@/utils/date';
import { useDocumentMutations, useEmployeeDocuments } from '@/hooks/queries/employee/useEmployeeProfile';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';

const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';
const MAX_BYTES = 10 * 1024 * 1024;
const size = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

type Errors = { title?: string; document?: string };

/** Upload dialog: title + one PDF / image (max 10 MB). */
function UploadDialog({ employeeId, open, onClose }: { employeeId: number; open: boolean; onClose: () => void }) {
  const { upload } = useDocumentMutations(employeeId);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const input = useRef<HTMLInputElement>(null);
  const reset = () => { setTitle(''); setFile(null); setErrors({}); };

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!ACCEPT.split(',').includes(f.type)) return setErrors((e) => ({ ...e, document: 'Upload a PDF, JPG, PNG or WebP file' }));
    if (f.size > MAX_BYTES) return setErrors((e) => ({ ...e, document: 'Document must be 10 MB or smaller' }));
    setFile(f); setErrors((e) => ({ ...e, document: undefined }));
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').slice(0, 150));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = { title: title.trim() ? undefined : 'This field is required', document: file ? undefined : 'Choose a file to upload' };
    setErrors(next);
    if (next.title || next.document || !file) return;
    upload.mutate({ title: title.trim(), file }, {
      onSuccess: () => { toast.success('Document uploaded successfully.'); reset(); onClose(); },
      onError: (err) => (err instanceof ApiError && Object.keys(err.errors).length ? setErrors(err.errors) : toast.error(err.message)),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !upload.isPending) { reset(); onClose(); } }}>
      {open && (
        <DialogContent title="Upload Document" size="sm">
          <form noValidate onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="doc-title" className="mb-1.5 block text-xs font-medium">Title<span className="ml-0.5 text-primary">*</span></label>
              <Input id="doc-title" value={title} maxLength={150} placeholder="e.g. Passport" state={errors.title ? 'invalid' : 'default'} onChange={(e) => setTitle(e.target.value)} />
              {errors.title && <p role="alert" className="mt-1 text-xs text-destructive">{errors.title}</p>}
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-medium">Document<span className="ml-0.5 text-primary">*</span></span>
              <button type="button" onClick={() => input.current?.click()}
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
                className={`flex w-full flex-col items-center gap-1.5 rounded-md border border-dashed px-3 py-5 text-xs hover:border-primary hover:bg-accent ${errors.document ? 'border-destructive' : 'border-input'}`}>
                <Upload className="size-5 text-primary" />
                {file ? <span className="font-medium">{file.name} · {size(file.size)}</span> : <span>Drop a file here or <span className="text-primary">browse</span></span>}
                <span className="text-muted-foreground">PDF, JPG, PNG or WebP · up to 10 MB</span>
              </button>
              <input ref={input} type="file" accept={ACCEPT} hidden aria-label="Document file" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              {errors.document && <p role="alert" className="mt-1 text-xs text-destructive">{errors.document}</p>}
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={upload.isPending}>
                {upload.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} {upload.isPending ? 'Uploading…' : 'Save'}
              </Button>
            </div>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}

/** Documents tab: the employee's files (ID proofs, certificates …): upload, open / download, delete. */
export function DocumentsTab({ employeeId }: { employeeId: number }) {
  const { data: docs, isPending } = useEmployeeDocuments(employeeId);
  const { remove } = useDocumentMutations(employeeId);
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState<{ id: number; title: string } | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2">
        <h2 className="text-[15px] font-semibold">Documents</h2>
        <Button size="sm" onClick={() => setUploading(true)}><Plus className="size-3.5" /> Upload</Button>
      </div>
      {isPending ? <PageLoader inline /> : !docs?.length ? (
        <EmptyState icon={FolderOpen} title="No documents have been uploaded for this employee" />
      ) : (
        <ul aria-label="Documents" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {docs.map((d) => {
            const Icon = d.mime_type === 'application/pdf' ? FileText : ImageIcon;
            return (
              <li key={d.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-primary"><Icon className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <a href={d.file_url} target="_blank" rel="noopener" className="block truncate text-[13px] font-semibold hover:text-primary">{d.title}</a>
                  <p className="truncate text-[11px] text-muted-foreground">{d.file_name} · {size(d.size_bytes)}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{formatDateTime(d.created_at)}{d.uploaded_by_name && ` · ${d.uploaded_by_name}`}</p>
                </div>
                <a href={d.file_url} download={d.file_name} aria-label={`Download ${d.title}`} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-primary"><Download className="size-3.5" /></a>
                <button type="button" aria-label={`Delete ${d.title}`} onClick={() => setConfirm({ id: d.id, title: d.title })}
                  className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-destructive"><Trash2 className="size-3.5" /></button>
              </li>
            );
          })}
        </ul>
      )}
      <UploadDialog employeeId={employeeId} open={uploading} onClose={() => setUploading(false)} />
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} busy={remove.isPending} confirmLabel="Delete"
        message={`Do you want to delete "${confirm?.title}"?`}
        onConfirm={() => confirm && remove.mutate(confirm.id, {
          onSuccess: () => { toast.success('Document deleted successfully.'); setConfirm(null); },
          onError: (err) => { toast.error(err.message); setConfirm(null); },
        })} />
    </div>
  );
}
