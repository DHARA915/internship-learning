import { useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { TemporaryPassword } from '../types/account.types';

interface Props { data: (TemporaryPassword & { username: string; name: string }) | null; onClose: () => void }

/** Shows a temporary password once. It is never stored in plain text, so it can't be shown again. */
export function TemporaryPasswordDialog({ data, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!data) return;
    try { await navigator.clipboard.writeText(data.temporary_password); setCopied(true); toast.success('Password copied.'); }
    catch { toast.error('Copy failed. Select the password and copy it yourself.'); }
  };
  return (
    <Dialog open={!!data} onOpenChange={(open) => { if (!open) { setCopied(false); onClose(); } }}>
      <DialogContent title="Temporary password" size="sm"
        footer={<Button onClick={() => { setCopied(false); onClose(); }}>Done</Button>}>
        {data && (
          <div className="space-y-4 text-[13px]">
            <p>Give these sign-in details to <b>{data.name}</b> in person or another private channel.</p>
            <dl className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Username</dt><dd className="font-semibold">{data.username}</dd></div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Password</dt>
                <dd className="flex items-center gap-2">
                  <code aria-label="Temporary password" className="rounded bg-muted px-2 py-1 font-mono text-[14px] tracking-wide select-all">{data.temporary_password}</code>
                  <Button variant="outline" size="iconSm" aria-label="Copy password" onClick={() => void copy()}>
                    {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                  </Button>
                </dd>
              </div>
            </dl>
            <p className="flex gap-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              <KeyRound className="mt-0.5 size-3.5 shrink-0 text-primary" />
              It works once and expires in {data.expires_in_hours} hours. They must set their own password when they sign in. This password won't be shown again.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
