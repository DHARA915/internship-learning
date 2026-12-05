import { cn } from '@/lib/cn';

/**
 * Shows saved rich text with the same styles as the editor. Only for HTML the server has already cleaned
 * (rich-text bodies are sanitized before they are saved).
 */
export function RichTextView({ html, className }: { html: string; className?: string }) {
  return <div className={cn('rich-text text-sm', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
