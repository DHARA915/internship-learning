import { Download, FileText } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { PageLoader } from '@/components/common/PageLoader';
import { RichTextView } from '@/components/common/rich-text';
import { usePolicy } from '@/hooks/queries/employee/usePolicies';

const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** "View Policy": the formatted text and its files; HR also sees who the policy is for. */
export function PolicyViewDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { data: data, isLoading, error } = usePolicy(id);
  const policyAudience = data?.audience;
  return (
    <Dialog open={!!id} onOpenChange={(open) => !open && onClose()}>
      {id && (
        <DialogContent size="lg" title={data?.title ?? 'Policy'} className="sm:w-[760px]">
          {isLoading ? <PageLoader inline /> : error || !data ? <p className="text-sm text-destructive">{error?.message ?? 'Policy not found'}</p> : (
            <>
              {policyAudience && (
                <div className="mb-4 rounded-md bg-muted px-3 py-2 text-xs">
                  <span className="font-semibold">Visible to: </span>
                  {data.is_visible_to_all ? 'All employees' : (
                    [
                      ...policyAudience.departments.map((department) => `${department.name} (department)`),
                      ...policyAudience.job_positions.map((job_position) => `${job_position.name}${job_position.department ? ` – ${job_position.department}` : ''} (job position)`),
                      ...policyAudience.employees.map((employee) => employee.name),
                    ].join(', ') || 'Nobody yet'
                  )}
                  {!data.is_published && <Badge className="ml-2">Draft</Badge>}
                </div>
              )}
              <RichTextView html={data.body} />
              {data.attachments.length > 0 && (
                <div className="mt-5 border-t border-border pt-3">
                  <h3 className="mb-2 text-xs font-semibold text-text-label">Attachments</h3>
                  <ul className="space-y-1.5">
                    {data.attachments.map((attachment) => (
                      <li key={attachment.id} className="flex items-center gap-2 text-xs">
                        <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                        <a href={attachment.file_url} target="_blank" rel="noreferrer" download={attachment.file_name} className="min-w-0 truncate text-primary hover:underline">{attachment.file_name}</a>
                        <span className="text-muted-foreground">{size(attachment.size_bytes)}</span>
                        <a href={attachment.file_url} download={attachment.file_name} aria-label={`Download ${attachment.file_name}`} className="ml-auto text-muted-foreground hover:text-foreground">
                          <Download className="size-3.5" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
