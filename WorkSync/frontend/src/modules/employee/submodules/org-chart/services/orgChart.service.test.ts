import { describe, expect, it } from 'vitest';
import { buildOrgTree, findOrgPath } from './orgChart.service';

const m = (id: number, name: string, manager: number | null) => ({ id, name, job_position: null, photo_url: null, reporting_manager_id: manager });
const members = [m(1, 'Adam Admin', null), m(2, 'Emily Carter', 1), m(3, 'Ethan Park', 2), m(4, 'Zoe Anderson', 1), m(5, 'Loop A', 6), m(6, 'Loop B', 5)];

describe('org chart tree', () => {
  it('builds the hierarchy under the chosen manager', () => {
    const t = buildOrgTree(members, 1)!;
    expect(t.children.map((orgNode) => orgNode.member.name)).toEqual(['Emily Carter', 'Zoe Anderson']);
    expect(t.children[0]!.children[0]!.member.name).toBe('Ethan Park');
    expect(buildOrgTree(members, 2)!.children).toHaveLength(1);
  });

  it('survives a reporting loop', () => {
    const t = buildOrgTree(members, 5)!;
    expect(t.children[0]!.member.id).toBe(6);
    expect(t.children[0]!.children).toEqual([]);
  });

  it('finds the path to a searched name', () => {
    const t = buildOrgTree(members, 1)!;
    expect(findOrgPath(t, 'ethan')).toEqual({ ids: [1, 2, 3], matchId: 3 });
    expect(findOrgPath(t, 'nobody')).toBeNull();
    expect(findOrgPath(t, '  ')).toBeNull();
  });
});
