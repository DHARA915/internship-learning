import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { OrgChart, OrgChartMember, OrgNode, OrgSearchPath } from '../types/orgChart.types';

export const orgChartService = {
  get: async () => (await httpClient.get<OrgChart>(endpoints.orgChart)).data,
};

/** The reporting hierarchy under `rootId` (each person once, so a reporting loop cannot recurse forever). */
export function buildOrgTree(members: OrgChartMember[], rootId: number): OrgNode | null {
  const byManager = new Map<number, OrgChartMember[]>();
  for (const orgChartMember of members) {
    if (orgChartMember.reporting_manager_id === null) continue;
    byManager.set(orgChartMember.reporting_manager_id, [...(byManager.get(orgChartMember.reporting_manager_id) ?? []), orgChartMember]);
  }

  console.log('byManager', byManager);

  const root = members.find((member) => member.id === rootId);
  if (!root) return null;
  const seen = new Set<number>();
  const grow = (member: OrgChartMember): OrgNode => {
    seen.add(member.id);
    const kids = (byManager.get(member.id) ?? []).filter((orgChartMember) => !seen.has(orgChartMember.id));
    kids.forEach((kid) => seen.add(kid.id));
    return { member, children: kids.map(grow) };
  };
  return grow(root);
}

/** Nearest person (breadth first) whose name contains `query`, with the path to them; null when nobody matches. */
export function findOrgPath(root: OrgNode, query: string): OrgSearchPath | null {
  const queryBuilder = query.trim().toLowerCase();
  if (!queryBuilder) return null;
  const queue: { node: OrgNode; ids: number[] }[] = [{ node: root, ids: [root.member.id] }];
  while (queue.length) {
    const { node, ids } = queue.shift()!;
    if (node.member.name.toLowerCase().includes(queryBuilder)) return { ids, matchId: node.member.id };
    node.children.forEach((orgNode) => queue.push({ node: orgNode, ids: [...ids, orgNode.member.id] }));
  }
  return null;
}
