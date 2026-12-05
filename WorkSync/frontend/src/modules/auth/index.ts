// Public API of the auth module — import from '@/modules/auth' only.
export { authRoutes, accountRoutes } from './auth.routes';
export { authService } from './services/auth.service';
export { preferenceService } from './services/preference.service';
export type { AuthUser, AuthAccess, Session, Scope, FieldGroup, FieldAccess } from './types/auth.types';
