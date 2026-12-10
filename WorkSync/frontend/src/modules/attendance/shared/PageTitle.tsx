import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';

/** Sets the browser tab title. Pages shown inside an employee's profile leave it out, so the profile keeps its own title. */
export function PageTitle({ value }: { value: string }) {
  useDocumentTitle(value);
  return null;
}
