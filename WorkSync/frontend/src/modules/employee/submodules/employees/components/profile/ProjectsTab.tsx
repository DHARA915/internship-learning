import { lazy, Suspense } from 'react';

// The Project module's own page, loaded when the tab is opened (the module also reads from Employee, so it is not imported up front).
const ProjectsPage = lazy(() => import('@/modules/project/submodules/projects/pages/ProjectsPage'));

/**
 * Employee profile → Projects: every project this employee belongs to, read-only for every role — informational, not a place to
 * manage them (Projects itself stays the Project menu's own job). Shown on every profile, whoever is viewing.
 */
export function ProjectsTab({ employeeId }: { employeeId: number }) {
  return (
    <Suspense fallback={<p className="text-sm text-text-soft">Loading…</p>}>
      <ProjectsPage employeeId={employeeId} />
    </Suspense>
  );
}
