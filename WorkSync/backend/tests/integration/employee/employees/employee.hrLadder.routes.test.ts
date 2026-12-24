import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { accountRepository } from '../../../../src/repositories/access/access.account.repository.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { disciplinaryRepository } from '../../../../src/repositories/employee/employee.disciplinary.repository.js';
import { documentRequestRepository } from '../../../../src/repositories/employee/employee.documentRequest.repository.js';
import { employeeRepository } from '../../../../src/repositories/employee/employee.employees.repository.js';
import { employeeProfileRepository } from '../../../../src/repositories/employee/employee.profile.repository.js';
import { shiftRosterRepository } from '../../../../src/repositories/employee/employee.shiftRoster.repository.js';
import { workTypeRequestRepository } from '../../../../src/repositories/employee/employee.workTypeRequest.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder: unknown) => queryBuilder) }));
vi.mock('../../../../src/repositories/access/access.account.repository.js', () => ({
  accountRepository: { list: vi.fn(), findById: vi.fn(), manualRoles: vi.fn(async () => []), setRoles: vi.fn(), create: vi.fn(async () => 60), employee: vi.fn(), usernameTaken: vi.fn(async () => false), deactivateForEmployees: vi.fn(async () => []), otherActiveSuperAdmins: vi.fn(async () => 1) },
}));
vi.mock('../../../../src/repositories/employee/employee.employees.repository.js', () => ({
  PERSONAL_GROUP: ['email'],
  employeeRepository: {
    list: vi.fn(), findById: vi.fn(), exists: vi.fn(async () => ({ id: 1 })), managerChain: vi.fn(async () => []), orgParents: vi.fn(async () => ({ positionDepartment: null, rolePosition: null })),
    update: vi.fn(), setActive: vi.fn(async () => 1), remove: vi.fn(async () => ({ deleted: 1, photos: [] })), getPhoto: vi.fn(async () => null), setPhoto: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/employee/employee.profile.repository.js', () => ({
  employeeProfileRepository: { createNote: vi.fn(async () => ({ id: 1 })), deleteNote: vi.fn(async () => 1), createDocument: vi.fn(async () => ({ id: 1 })), deleteDocument: vi.fn(async () => null), addHistory: vi.fn(), tagNames: vi.fn(async () => new Map()) },
}));
vi.mock('../../../../src/repositories/employee/employee.disciplinary.repository.js', () => ({
  loginBlockedSql: () => 'false',
  disciplinaryRepository: {
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({})), list: vi.fn(), findById: vi.fn(), employeeIds: vi.fn(), missingEmployees: vi.fn(async () => []), create: vi.fn(async () => 5),
    actionType: vi.fn(async () => ({ id: 1, action_type: 'warning', block_login: false })), update: vi.fn(), removeEmployee: vi.fn(), remove: vi.fn(async () => []), options: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/employee/employee.shiftRoster.repository.js', () => ({
  shiftRosterRepository: { employee: vi.fn(async (id: number) => ({ id, name: `E${id}`, is_active: true })), shiftExists: vi.fn(async () => true), setEntries: vi.fn(), editable: vi.fn(), shifts: vi.fn(async () => []) },
}));
vi.mock('../../../../src/repositories/employee/employee.workTypeRequest.repository.js', () => ({ workTypeRequestRepository: { list: vi.fn(), findById: vi.fn(), inScope: vi.fn(async (ids: number[]) => new Set(ids)), remove: vi.fn(async () => 1) } }));
vi.mock('../../../../src/repositories/employee/employee.documentRequest.repository.js', () => ({
  documentRequestRepository: {
    listItems: vi.fn(), listGroups: vi.fn(), group: vi.fn(), groupEmployees: vi.fn(), inScope: vi.fn(async (ids: number[]) => new Set(ids)), activeEmployees: vi.fn(async (ids: number[]) => new Set(ids)),
    createGroup: vi.fn(async () => 3), options: vi.fn(),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const employees = vi.mocked(employeeRepository);
const profile = vi.mocked(employeeProfileRepository);
const discipline = vi.mocked(disciplinaryRepository);

/** The company of this test: two HR Managers, an HR Executive and an employee. */
const HR_MANAGER = 7, OTHER_HR_MANAGER = 10, HR_EXECUTIVE = 8, EMPLOYEE = 9;
const RANKS = new Map([[HR_MANAGER, 3], [OTHER_HR_MANAGER, 3], [HR_EXECUTIVE, 2], [EMPLOYEE, 1]]);
const EVERYONE = [...RANKS.keys()];
const ROLES = { hr_manager: { id: 5, key: 'hr_manager', name: 'HR Manager', grants_all: false }, hr_executive: { id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false }, super_admin: { id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true } };
const KEYS = [
  ...['view', 'edit', 'archive', 'delete'].map((action) => `employee.employee.${action}`), ...['document.create', 'document.delete', 'note.create', 'note.delete'].map((key) => `employee.${key}`),
  ...['view', 'create', 'edit', 'delete'].map((action) => `employee.disciplinary_action.${action}`), ...['view', 'edit'].map((action) => `employee.shift_roster.${action}`),
  ...['view', 'delete'].map((action) => `employee.work_type_request.${action}`), ...['view', 'create', 'edit', 'delete'].map((action) => `employee.document_request.${action}`),
  'payroll.contract.create', 'payroll.contract.edit', 'access.account.view', 'access.account.edit',
];

/** Signs in as `employeeId` with the role, holding every key above over the whole company. */
async function signedInAs(role: keyof typeof ROLES, employeeId: number | null) {
  const user = adminUser({ id: 50, username: 'olivia', employee_id: employeeId });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  const { id } = ROLES[role];
  access.expand.mockResolvedValue({ roles: [ROLES[role]], grants: KEYS.map((key) => ({ role_id: id, key, scope: 'all' as const })), fields: ['personal', 'sensitive'].map((group) => ({ role_id: id, field_group: group, access: 'edit' })) as never });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const PERSONAL = {
  badge_id: 'EMP0100', first_name: 'Dhruv', last_name: 'Patel', email: 'd@x.com', phone: '+91 98765 43210', gender: 'Male', address: 'CG Road', country: 'India', state: 'Gujarat', city: 'Ahmedabad', zip: '380009',
  dob: '1999-08-10', qualification: 'B.E.', experience: '2', marital_status: 'Single', children: '0', emergency_contact: '+91 90000 00000', emergency_contact_name: 'Asha Patel', emergency_contact_relation: 'Mother',
};
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const PDF = Buffer.from('%PDF-1.4\n%test\n');
const person = (id: number) => ({ id, name: `E${id}`, badge_id: null, photo_url: null, is_active: true });

beforeEach(() => {
  vi.clearAllMocks();
  access.ranksOf.mockImplementation(async (ids: number[]) => new Map(ids.map((id) => [id, RANKS.get(id) ?? 1])));
  employees.findById.mockImplementation(async (id: number) => ({ employee: { id }, work: null, bank: null, tag_ids: [], summary: { full_name: `E${id}` } }) as never);
});

describe('employee profiles and the HR ladder', () => {
  it('the list and the profile say what may be changed: not your own record, not that of someone at your level', async () => {
    employees.list.mockResolvedValue({ rows: EVERYONE.map((id) => ({ id })) as never, total: 4 });
    const agent = await signedInAs('hr_manager', HR_MANAGER);
    const rows = (await agent.get('/api/employees')).body.data as { id: number; can: Record<string, boolean> }[];
    const all = (value: boolean) => ({ edit: value, archive: value, delete: value, add_document: value, delete_document: value, create_contract: value, edit_contract: value });
    expect(Object.fromEntries(rows.map((row) => [row.id, row.can]))).toEqual({ [HR_MANAGER]: all(false), [OTHER_HR_MANAGER]: all(false), [HR_EXECUTIVE]: all(true), [EMPLOYEE]: all(true) });
    expect((await agent.get(`/api/employees/${HR_MANAGER}`)).body.can).toEqual(all(false));
  });

  it('the HR Manager cannot edit their own profile, photo, documents or notes, nor those of another HR Manager', async () => {
    const agent = await signedInAs('hr_manager', HR_MANAGER);
    for (const [id, message] of [[HR_MANAGER, /your own profile\. Ask the Super Admin/], [OTHER_HR_MANAGER, /the Super Admin looks after the HR Manager/]] as const) {
      const answers = [
        await agent.put(`/api/employees/${id}`).send({ personal: PERSONAL }),
        await agent.post(`/api/employees/${id}/photo`).attach('photo', PNG, { filename: 'a.png', contentType: 'image/png' }),
        await agent.delete(`/api/employees/${id}/photo`),
        await agent.post(`/api/employees/${id}/documents`).field('title', 'ID').attach('document', PDF, { filename: 'a.pdf', contentType: 'application/pdf' }),
        await agent.delete(`/api/employees/${id}/documents/4`),
        await agent.post(`/api/employees/${id}/notes`).send({ description: 'x' }),
        await agent.delete(`/api/employees/${id}/notes/4`),
      ];
      expect(answers.map((answer) => answer.status)).toEqual(answers.map(() => 403));
      for (const answer of answers) expect(answer.body.message).toMatch(message);
    }
    for (const write of [employees.update, employees.setPhoto, profile.createDocument, profile.deleteDocument, profile.createNote, profile.deleteNote]) expect(write).not.toHaveBeenCalled();
  });

  it('the HR Manager still edits everyone below them, and the Super Admin edits the HR Manager', async () => {
    const hrManager = await signedInAs('hr_manager', HR_MANAGER);
    for (const id of [HR_EXECUTIVE, EMPLOYEE]) expect((await hrManager.put(`/api/employees/${id}`).send({ personal: PERSONAL })).status).toBe(200);
    const admin = await signedInAs('super_admin', null);
    expect((await admin.put(`/api/employees/${HR_MANAGER}`).send({ personal: PERSONAL })).status).toBe(200);
  });

  it('an HR Executive edits employees only: not themselves, not the HR Manager', async () => {
    const agent = await signedInAs('hr_executive', HR_EXECUTIVE);
    expect((await agent.put(`/api/employees/${EMPLOYEE}`).send({ personal: PERSONAL })).status).toBe(200);
    expect((await agent.put(`/api/employees/${HR_EXECUTIVE}`).send({ personal: PERSONAL })).body.message).toMatch(/your own profile\. Ask the HR Manager or the Super Admin/);
    expect((await agent.put(`/api/employees/${HR_MANAGER}`).send({ personal: PERSONAL })).status).toBe(403);
    expect(employees.update).toHaveBeenCalledTimes(1);
  });

  it('nobody archives or deletes someone at their own level', async () => {
    const agent = await signedInAs('hr_manager', HR_MANAGER);
    expect((await agent.post('/api/employees/archive').send({ ids: [EMPLOYEE, OTHER_HR_MANAGER], is_active: false })).status).toBe(403);
    expect((await agent.post('/api/employees/bulk-delete').send({ ids: [OTHER_HR_MANAGER] })).status).toBe(403);
    expect(employees.setActive).not.toHaveBeenCalled();
    expect(employees.remove).not.toHaveBeenCalled();
    expect((await agent.post('/api/employees/archive').send({ ids: [EMPLOYEE, HR_EXECUTIVE], is_active: false })).status).toBe(200);
  });
});

describe('disciplinary actions and the HR ladder', () => {
  const action = (employeeId: number) => ({ id: employeeId, action_type_id: 1, action_name: 'Warning', employees: [person(employeeId)], employee_count: 1, attachment_url: null });
  const form = (employeeId: number) => JSON.stringify({ employee_ids: [employeeId], action_type_id: 1, description: 'Late', start_date: '2026-12-05' });
  beforeEach(() => {
    discipline.findById.mockImplementation(async (id: number) => action(id) as never);
    discipline.employeeIds.mockImplementation(async (id: number) => [id]);
  });

  it('nobody changes or deletes an action about themselves, or takes one against someone at or above them', async () => {
    const hrManager = await signedInAs('hr_manager', HR_MANAGER);
    const own = [
      await hrManager.delete(`/api/disciplinary-actions/${HR_MANAGER}`), await hrManager.put(`/api/disciplinary-actions/${HR_MANAGER}`).field('data', form(EMPLOYEE)),
      await hrManager.post('/api/disciplinary-actions/bulk-delete').send({ ids: [EMPLOYEE, HR_MANAGER] }),
    ];
    expect(own.map((answer) => answer.status)).toEqual([403, 403, 403]);
    expect(own[0]!.body.message).toMatch(/about you\. Ask the Super Admin/);
    expect((await hrManager.post('/api/disciplinary-actions').field('data', form(OTHER_HR_MANAGER))).status).toBe(403);

    const hrExecutive = await signedInAs('hr_executive', HR_EXECUTIVE);
    expect((await hrExecutive.post('/api/disciplinary-actions').field('data', form(HR_MANAGER))).status).toBe(403);
    expect(discipline.create).not.toHaveBeenCalled();
    expect(discipline.update).not.toHaveBeenCalled();
    expect(discipline.remove).not.toHaveBeenCalled();
    expect((await hrExecutive.post('/api/disciplinary-actions').field('data', form(EMPLOYEE))).status).toBe(201);
  });

  it('the rows and the picker follow the same rule; an action with one person out of reach is not theirs to change', async () => {
    discipline.list.mockResolvedValue([...EVERYONE.map(action), { ...action(EMPLOYEE), id: 99, employees: [person(EMPLOYEE), person(HR_MANAGER)], employee_count: 2 }] as never);
    discipline.options.mockResolvedValue({ action_types: [], employees: EVERYONE.map(person) } as never);
    const agent = await signedInAs('hr_manager', HR_MANAGER);
    const rows = (await agent.get('/api/disciplinary-actions')).body.data as { id: number; can: { edit: boolean; delete: boolean } }[];
    expect(rows.filter((row) => row.can.edit && row.can.delete).map((row) => row.id)).toEqual([HR_EXECUTIVE, EMPLOYEE]);
    expect(rows.filter((row) => row.can.edit || row.can.delete)).toHaveLength(2);
    expect((await agent.get('/api/disciplinary-actions/options')).body.employees.map((employee: { id: number }) => employee.id)).toEqual([HR_EXECUTIVE, EMPLOYEE]);
  });
});

describe('rosters, requests and logins and the HR ladder', () => {
  it('an HR Executive changes the roster of employees, not of the HR Manager, who is not offered either', async () => {
    const roster = vi.mocked(shiftRosterRepository);
    roster.editable.mockResolvedValue(EVERYONE.map(person) as never);
    const agent = await signedInAs('hr_executive', HR_EXECUTIVE);
    const day = (employeeId: number) => agent.put('/api/shift-roster/entries').send({ employee_id: employeeId, date_from: '2099-01-05', shift_id: 1 });
    expect((await day(HR_MANAGER)).status).toBe(403);
    expect((await day(HR_EXECUTIVE)).status).toBe(422);
    expect(roster.setEntries).not.toHaveBeenCalled();
    expect((await day(EMPLOYEE)).status).toBe(200);
    expect((await agent.get('/api/shift-roster/options')).body.employees.map((employee: { id: number }) => employee.id)).toEqual([EMPLOYEE]);
  });

  it('the HR Manager withdraws their own request while it waits, never deletes it once decided, and deletes those of people below them', async () => {
    const requests = vi.mocked(workTypeRequestRepository);
    const row = (id: number, employeeId: number, status: string) => ({ id, employee: person(employeeId), status });
    requests.list.mockResolvedValue([row(1, HR_MANAGER, 'requested'), row(2, HR_MANAGER, 'canceled'), row(3, OTHER_HR_MANAGER, 'canceled'), row(4, HR_EXECUTIVE, 'canceled'), row(5, EMPLOYEE, 'requested')] as never);
    const agent = await signedInAs('hr_manager', HR_MANAGER);
    const rows = (await agent.get('/api/work-type-requests')).body.data as { id: number; can: { delete: boolean } }[];
    expect(rows.filter((item) => item.can.delete).map((item) => item.id)).toEqual([1, 4, 5]);
  });

  it('HR asks only people below them for a document, and deletes only documents of theirs', async () => {
    const documents = vi.mocked(documentRequestRepository);
    const item = (id: number, employeeId: number, groupId: number) => ({ id, document_request_id: groupId, employee: person(employeeId), status: 'approved', file_url: '/uploads/document-requests/a.pdf' });
    documents.options.mockResolvedValue({ employees: EVERYONE.map(person) } as never);
    documents.listItems.mockResolvedValue([item(1, HR_MANAGER, 3), item(2, EMPLOYEE, 3), item(3, EMPLOYEE, 4)] as never);
    documents.listGroups.mockResolvedValue([{ id: 3 }, { id: 4 }] as never);
    documents.groupEmployees.mockResolvedValue([{ document_request_id: 3, employee_id: HR_MANAGER }, { document_request_id: 3, employee_id: EMPLOYEE }, { document_request_id: 4, employee_id: EMPLOYEE }]);
    const agent = await signedInAs('hr_manager', HR_MANAGER);
    const ask = (...employeeIds: number[]) => agent.post('/api/document-requests').send({ title: 'Passport', employee_ids: employeeIds });
    expect((await ask(HR_MANAGER)).body.message).toMatch(/cannot ask for a document from yourself/);
    expect((await ask(EMPLOYEE, OTHER_HR_MANAGER)).status).toBe(403);
    expect(documents.createGroup).not.toHaveBeenCalled();
    expect((await agent.get('/api/document-requests/options')).body.employees.map((employee: { id: number }) => employee.id)).toEqual([HR_EXECUTIVE, EMPLOYEE]);
    const groups = (await agent.get('/api/document-requests')).body.data as { id: number; can: { delete: boolean }; items: { id: number; can: { delete: boolean } }[] }[];
    expect(groups.map((group) => [group.id, group.can.delete])).toEqual([[3, false], [4, true]]);
    expect(groups[0]!.items.map((documentItem) => [documentItem.id, documentItem.can.delete])).toEqual([[1, false], [2, true]]);
  });

  it('only the Super Admin gives the HR Manager role, or a role built on it: on an existing login and on a new one', async () => {
    const accounts = vi.mocked(accountRepository);
    const BUILT_ON_IT = { id: 6, key: 'hr_lead', name: 'HR Lead', grants_all: false, parent_role_id: 5 };
    const manual = [ROLES.hr_executive, ROLES.hr_manager, BUILT_ON_IT].map((role) => ({ ...role, description: null }));
    accounts.manualRoles.mockImplementation(async (ids?: number[]) => manual.filter((role) => !ids || ids.includes(role.id)));
    accounts.findById.mockResolvedValue({ id: 53, employee_id: EMPLOYEE, is_active: true, roles: [] } as never);
    accounts.employee.mockResolvedValue({ id: EMPLOYEE, is_active: true, badge_id: 'EMP0009', name: 'Hannah Kim', email: 'hannah@x.com' });
    // What each role is built on, as the real query returns it: the role and its ancestors.
    const rolesOf: Record<number, object[]> = { 1: [ROLES.super_admin], 4: [ROLES.hr_executive], 5: [ROLES.hr_manager], 6: [ROLES.hr_manager, BUILT_ON_IT] };
    const giving = async (role: 'hr_manager' | 'super_admin', employeeId: number | null) => {
      const agent = await signedInAs(role, employeeId);
      const own = ROLES[role].id;
      const grants = [...KEYS, 'access.account.create'].map((key) => ({ role_id: own, key, scope: 'all' as const }));
      access.baseRoleIds.mockResolvedValue([own]);
      access.expand.mockImplementation(async (ids: number[]) => ({ roles: (rolesOf[ids[0]!] ?? []) as never, grants: ids[0] === own ? grants : [], fields: [] }));
      return agent;
    };
    const hrManager = await giving('hr_manager', HR_MANAGER);
    for (const roleId of [5, 6]) {
      const change = await hrManager.put('/api/accounts/53/roles').send({ role_ids: [roleId] });
      expect(change.status).toBe(403);
      expect(change.body.message).toMatch(/^Only the Super Admin can give the HR (Manager|Lead) role$/);
      expect((await hrManager.post('/api/accounts').send({ employee_id: EMPLOYEE, username: 'hannah', role_ids: [roleId] })).status).toBe(403);
    }
    expect(accounts.setRoles).not.toHaveBeenCalled();
    expect(accounts.create).not.toHaveBeenCalled();
    const offered = (await hrManager.get('/api/accounts/roles')).body.data as { name: string; assignable: boolean; assign_block: string | null }[];
    expect(offered.map((role) => [role.name, role.assignable, role.assign_block])).toEqual([
      ['HR Executive', true, null], ['HR Manager', false, 'Only the Super Admin can give the HR Manager role'], ['HR Lead', false, 'Only the Super Admin can give the HR Lead role'],
    ]);
    expect((await hrManager.put('/api/accounts/53/roles').send({ role_ids: [4] })).status).toBe(200);
    expect((await (await giving('super_admin', null)).put('/api/accounts/53/roles').send({ role_ids: [5] })).status).toBe(200);
    expect(accounts.setRoles.mock.calls.map((call) => call[1])).toEqual([[4], [5]]);
    access.baseRoleIds.mockResolvedValue([1]);
  });

  it('a login is managed only by someone above its person', async () => {
    const accounts = vi.mocked(accountRepository);
    const account = (id: number, employeeId: number | null) => ({ id, employee_id: employeeId, is_active: true, roles: [] });
    accounts.list.mockResolvedValue({ rows: [account(50, HR_MANAGER), account(51, OTHER_HR_MANAGER), account(52, HR_EXECUTIVE), account(53, EMPLOYEE)] as never, total: 4 });
    accounts.findById.mockImplementation(async (id: number) => account(id, { 51: OTHER_HR_MANAGER, 52: HR_EXECUTIVE }[id] ?? null) as never);
    const agent = await signedInAs('hr_manager', HR_MANAGER);
    const rows = (await agent.get('/api/accounts')).body.data as { id: number; can: { manage: boolean } }[];
    expect(rows.filter((row) => row.can.manage).map((row) => row.id)).toEqual([52, 53]);
    expect((await agent.post('/api/accounts/51/reset-password')).status).toBe(403);
    expect(users.setPassword).not.toHaveBeenCalled();
    expect((await agent.post('/api/accounts/52/reset-password')).status).toBe(200);
  });
});
