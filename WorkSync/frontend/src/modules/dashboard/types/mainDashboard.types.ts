/** Which Main Dashboard the server built: everyone (company), the viewer's reports (team) or only the viewer (personal). */
export type MainDashboardView = 'company' | 'team' | 'personal';

/** One headline number from a module's own Dashboard (Attendance, Leave, Assets, Payroll, Recruitment, Project). */
export interface ModuleCard { key: string; label: string; value: string; hint: string; to: string }

export interface MainDashboard {
  view: MainDashboardView;
  /** One card per module the viewer may open; the numbers match that module's own Dashboard page exactly. */
  modules: ModuleCard[];
}
