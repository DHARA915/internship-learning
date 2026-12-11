import type { ReturnCondition } from '../../request-allocation/types/requestAllocation.types';

export interface DashboardHeld { employee_name: string; badge_id: string | null; asset_name: string; serial_no: string; assigned_at: string }
export interface DashboardReturned { employee_name: string; badge_id: string | null; asset_name: string; serial_no: string; return_date: string; return_condition: ReturnCondition }

/** The Assets dashboard: my own assets, or my team's / everyone's. */
export interface AssetDashboard {
  view: 'own' | 'team'; today: string; headcount: number;
  holding: { units: number; people: number };
  requests: { requested: number; approved: number; rejected: number };
  pending_returns: number | null; waiting_requests: number | null;
  year: { year: number; handovers: number; by_month: { month: number; count: number }[] };
  by_category: { name: string; count: number }[];
  held: DashboardHeld[]; recent_returns: DashboardReturned[];
  stock: { total: number; available: number; allocated: number; damaged: number; lost: number } | null;
}
