import { describe, expect, it } from 'vitest';
import { buildOrgTree, findOrgPath } from '@/modules/employee/submodules/org-chart/services/orgChart.service';

const member = (id: number, name: string, manager: number | null) => ({ id, name, job_position: null, photo_url: null, reporting_manager_id: manager });
const members = [member(1, 'Adam Admin', null), member(2, 'Emily Carter', 1), member(3, 'Ethan Park', 2), member(4, 'Zoe Anderson', 1), member(5, 'Loop A', 6), member(6, 'Loop B', 5)];

describe('org chart tree', () => {
  it('builds the hierarchy under the chosen manager', () => {
    const currentOrgNode = buildOrgTree(members, 1)!;
    expect(currentOrgNode.children.map((orgNode) => orgNode.member.name)).toEqual(['Emily Carter', 'Zoe Anderson']);
    expect(currentOrgNode.children[0]!.children[0]!.member.name).toBe('Ethan Park');
    expect(buildOrgTree(members, 2)!.children).toHaveLength(1);
  });

  it('survives a reporting loop', () => {
    const orgNode = buildOrgTree(members, 5)!;
    expect(orgNode.children[0]!.member.id).toBe(6);
    expect(orgNode.children[0]!.children).toEqual([]);
  });

  it('finds the path to a searched name', () => {
    const orgNode = buildOrgTree(members, 1)!;
    expect(findOrgPath(orgNode, 'ethan')).toEqual({ ids: [1, 2, 3], matchId: 3 });
    expect(findOrgPath(orgNode, 'nobody')).toBeNull();
    expect(findOrgPath(orgNode, '  ')).toBeNull();
  });
});
