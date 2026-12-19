// Public API of the project module — import from '@/modules/project' only.
export { projectRoutes } from './project.routes';
export { projectService } from './submodules/projects/services/project.service';
export type { Project, ProjectBody, ProjectPage, ProjectParams, ProjectStatus } from './submodules/projects/types/project.types';
