import type { ReactNode } from 'react';
import { usePermission, type PermissionReq } from '@/hooks/auth/usePermission';

interface CanProps {
  /** Permission key, or several (any of them is enough). */
  permission: PermissionReq;
  children: ReactNode;
  /** Rendered instead when not allowed (default: nothing). */
  fallback?: ReactNode;
}

/** Renders its children only when the user holds the permission. UI only; the server enforces access. */
export function Can({ permission, children, fallback = null }: CanProps) {
  return usePermission().can(permission) ? <>{children}</> : <>{fallback}</>;
}
