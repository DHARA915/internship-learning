/** "Name (BADGE)", as Horilla lists employees in pickers and details. */
export const employeeLabel = (event: { name: string; badge_id: string | null }) => (event.badge_id ? `${event.name} (${event.badge_id})` : event.name);
