import { createBrowserRouter } from 'react-router';
import SetupPage from '@/app/SetupPage';

/**
 * Root router. Layouts and lazily-loaded module route trees are added here, e.g.
 *   { path: 'employee', lazy: () => import('@/modules/employee').then((m) => ({ Component: … })) }
 */
export const router = createBrowserRouter([
  { path: '/', Component: SetupPage },
]);
