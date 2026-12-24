import { vi } from 'vitest';

/** vi.mock factories shared by the route tests (repositories are mocked; no database). */
export const userRepositoryMock = () => ({
  userRepository: {
    findByLogin: vi.fn(), findById: vi.fn(), recordLogin: vi.fn(), recordFailedLogin: vi.fn(async () => false),
    setPassword: vi.fn(async () => 2), bumpSessionVersion: vi.fn(async () => 2), isTokenRevoked: vi.fn(async () => false), revokeToken: vi.fn(async () => undefined),
  },
});

export const SUPER_ADMIN_ROLE = { id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true };

/** Every signed-in test user is a Super Admin unless a test overrides `expand`. */
export const accessRepositoryMock = () => ({
  accessRepository: {
    baseRoleIds: vi.fn(async () => [1]),
    expand: vi.fn(async () => ({ roles: [SUPER_ADMIN_ROLE], grants: [], fields: [] })),
    // Nobody in a route test holds an HR rank unless a test says so.
    ranksOf: vi.fn(async () => new Map<number, number>()),
    namesOf: vi.fn(async (ids: number[]) => ids.map((id) => `Employee ${id}`)),
    // By default every employee counts as holding the permission (a stand-in "has everything" set); a test that checks the
    // permission-holders restriction mocks this with a real Set naming only the employees who should pass.
    employeesWithPermission: vi.fn(async (_key: string) => ({ has: () => true }) as unknown as Set<number>),
  },
});

export const auditRepositoryMock = () => ({ auditRepository: { insert: vi.fn(), list: vi.fn() } });
