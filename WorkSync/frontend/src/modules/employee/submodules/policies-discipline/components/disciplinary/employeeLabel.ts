/** "Name (BADGE)", as Horilla lists employees in pickers and details. */
export const employeeLabel = (e: { name: string; badge_id: string | null }) => (e.badge_id ? `${e.name} (${e.badge_id})` : e.name);
