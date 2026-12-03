import { useEffect } from 'react';
import { useAppDispatch } from '@/hooks/store/useAppStore';
import { setPageCrumb } from '@/store/slices/ui.slice';

/** Shows `label` as the last breadcrumb while the page is open (e.g. "Daniel Nguyen (EMP0002)"). */
export function usePageCrumb(label: string | undefined) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!label) return;
    dispatch(setPageCrumb(label));
    return () => { dispatch(setPageCrumb(null)); };
  }, [label, dispatch]);
}
