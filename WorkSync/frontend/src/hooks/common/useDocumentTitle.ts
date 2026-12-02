import { useEffect } from 'react';
import { APP_NAME } from '@/constants/app';

/** Sets the browser tab title as "<page> - <APP_NAME>" (or just APP_NAME). */
export function useDocumentTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} - ${APP_NAME}` : APP_NAME;
  }, [page]);
}
