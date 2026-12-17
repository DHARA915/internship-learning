import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { salaryStructureRepository } from '../../../../src/repositories/payroll/payroll.salaryStructure.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/payroll/payroll.salaryStructure.repository.js', () => ({
  salaryStructureRepository: {
    list: vi.fn(), findById: vi.fn(), lines: vi.fn(), componentsByIds: vi.fn(), componentIdsOf: vi.fn(), nameTaken: vi.fn(),
    create: vi.fn(), update: vi.fn(), setActive: vi.fn(), usage: vi.fn(), remove: vi.fn(),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(salaryStructureRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const URL = '/api/payroll/salary-structures';
const key = (action: string) => `payroll.salary_structure.${action}`;

/** Signs in as someone holding exactly these keys (none given = Super Admin). */
async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((grantKey) => ({ role_id: 4, key: grantKey, scope: 'all' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}

const STRUCTURE = { id: 1, name: 'Standard Employee', description: null, is_active: true, created_at: '2027-02-02T09:00:00Z', updated_at: '2027-02-02T09:00:00Z' };
const LINE = { structure_id: 1, component_active: true };
const HOUSE_RENT = { ...LINE, component_id: 1, name: 'House Rent Allowance', kind: 'allowance' as const, calc_type: 'percent_of_basic' as const, value: 40, value_override: null };
const LINES = [
  HOUSE_RENT,
  { ...LINE, component_id: 2, name: 'Special Allowance', kind: 'allowance' as const, calc_type: 'fixed' as const, value: 300, value_override: null },
  { ...LINE, component_id: 3, name: 'Pension Contribution', kind: 'deduction' as const, calc_type: 'percent_of_basic' as const, value: 12, value_override: null },
  { ...LINE, component_id: 4, name: 'Payroll Tax', kind: 'deduction' as const, calc_type: 'fixed' as const, value: 120, value_override: null },
];
const CHOICE_OF_HOUSE_RENT = { id: 1, name: 'House Rent Allowance', kind: 'allowance' as const, calc_type: 'percent_of_basic' as const, is_active: true };
const CHOICES = LINES.map((line) => ({ id: line.component_id, name: line.name, kind: line.kind, calc_type: line.calc_type, is_active: true }));
const BODY = { name: 'Standard Employee', components: [{ component_id: 1, value_override: null }, { component_id: 3, value_override: null }] };

beforeEach(() => {
  vi.clearAllMocks();
  repo.list.mockResolvedValue([STRUCTURE]);
  repo.findById.mockResolvedValue(STRUCTURE);
  repo.lines.mockResolvedValue(LINES);
  repo.componentsByIds.mockResolvedValue(CHOICES);
  repo.componentIdsOf.mockResolvedValue([]);
  repo.nameTaken.mockResolvedValue(false);
  repo.create.mockResolvedValue(1);
  repo.usage.mockResolvedValue([]);
});

describe('Payroll salary structures: who may do what', () => {
  it('the view key reads the list; another feature\'s key gets 403', async () => {
    expect((await (await signedIn(key('view'))).get(URL)).status).toBe(200);
    expect((await (await signedIn()).get(URL)).status).toBe(200);
    expect((await (await signedIn('payroll.salary_component.view')).get(URL)).status).toBe(403);
  });

  it('a viewer cannot create, edit, archive or delete', async () => {
    const agent = await signedIn(key('view'));
    expect((await agent.post(URL).send(BODY)).status).toBe(403);
    expect((await agent.put(`${URL}/1`).send(BODY)).status).toBe(403);
    expect((await agent.post(`${URL}/1/archive`)).status).toBe(403);
    expect((await agent.delete(`${URL}/1`)).status).toBe(403);
    expect(repo.create).not.toHaveBeenCalled();
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await signedIn(key('create'))).post(URL).send(BODY)).status).toBe(201);
    expect((await (await signedIn(key('edit'))).put(`${URL}/1`).send(BODY)).status).toBe(200);
    expect((await (await signedIn(key('edit'))).post(`${URL}/1/archive`)).status).toBe(200);
    expect((await (await signedIn(key('delete'))).delete(`${URL}/1`)).status).toBe(200);
  });
});

describe('Payroll salary structures: what is shown', () => {
  it('the list counts the components and totals the allowances and deductions on the sample basic of 6,500', async () => {
    const res = await (await signedIn()).get(URL);
    expect(res.body.data[0]).toMatchObject({ name: 'Standard Employee', component_count: 4, allowances_total: 2900, deductions_total: 900 });
  });

  it('the details work out every line, with an override replacing the component\'s own value', async () => {
    repo.lines.mockResolvedValue([{ ...HOUSE_RENT, value_override: 50 }, ...LINES.slice(1)]);
    const res = await (await signedIn()).get(`${URL}/1`);
    expect(res.body.basic).toBe(6500);
    expect(res.body.lines[0]).toMatchObject({ name: 'House Rent Allowance', value: 40, value_override: 50, effective_value: 50, amount: 3250 });
    expect(res.body.totals).toEqual({ allowances: 3550, gross: 10050, deductions: 900, net: 9150 });
  });

  it('answers 404 for a structure that is gone', async () => {
    repo.findById.mockResolvedValue(undefined);
    const agent = await signedIn();
    expect((await agent.get(`${URL}/9`)).status).toBe(404);
    expect((await agent.put(`${URL}/9`).send(BODY)).status).toBe(404);
    expect((await agent.delete(`${URL}/9`)).status).toBe(404);
    expect((await agent.get(`${URL}/abc`)).status).toBe(404);
  });
});

describe('Payroll salary structures: rules', () => {
  it('creates with a trimmed name and its components, and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn()).post(URL).send({ ...BODY, name: '  Standard Employee  ', description: '  Everyone  ', components: [{ component_id: '1', value_override: '' }, { component_id: 3, value_override: '15' }] });
    expect(res.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith({
      name: 'Standard Employee', description: 'Everyone', components: [{ component_id: 1, value_override: null }, { component_id: 3, value_override: 15 }],
    }, 5);
    expect(publish).toHaveBeenCalledWith('payroll');
  });

  it('a structure with no components is allowed (basic pay only)', async () => {
    expect((await (await signedIn()).post(URL).send({ name: 'Basic only' })).status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ components: [] }), 5);
  });

  it('asks for the name, under the name field', async () => {
    const res = await (await signedIn()).post(URL).send({ name: '  ', components: [] });
    expect(res.status).toBe(422);
    expect(res.body.errors.name).toBe('Enter the name');
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses a name that exists (409) and says what to do', async () => {
    repo.nameTaken.mockResolvedValue(true);
    const res = await (await signedIn()).post(URL).send(BODY);
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('A salary structure named "Standard Employee" already exists. Edit it, or use another name.');
  });

  it('editing checks the name against the other structures only', async () => {
    await (await signedIn()).put(`${URL}/1`).send(BODY);
    expect(repo.nameTaken).toHaveBeenCalledWith('Standard Employee', 1);
    expect(repo.update).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Standard Employee' }));
  });

  it('refuses the same component twice, under that row', async () => {
    const res = await (await signedIn()).post(URL).send({ ...BODY, components: [{ component_id: 1 }, { component_id: 1 }] });
    expect(res.status).toBe(422);
    expect(res.body.errors['components.1.component_id']).toBe('This component is already in the structure.');
  });

  it('refuses a percent override of 0 or above 100, and a negative one, under that row', async () => {
    const agent = await signedIn();
    expect((await agent.post(URL).send({ ...BODY, components: [{ component_id: 1, value_override: 0 }] })).body.errors['components.0.value_override']).toBe('A percent must be above 0 and at most 100');
    expect((await agent.post(URL).send({ ...BODY, components: [{ component_id: 1, value_override: 101 }] })).body.errors['components.0.value_override']).toBe('A percent must be above 0 and at most 100');
    expect((await agent.post(URL).send({ ...BODY, components: [{ component_id: 2, value_override: -1 }] })).body.errors['components.0.value_override']).toBe('The value cannot be negative');
    expect((await agent.post(URL).send({ ...BODY, components: [{ component_id: 2, value_override: 0 }] })).status).toBe(201);
  });

  it('refuses a component that is gone, or archived and not already in the structure', async () => {
    repo.componentsByIds.mockResolvedValue([{ ...CHOICE_OF_HOUSE_RENT, is_active: false }]);
    const agent = await signedIn();
    const archived = await agent.post(URL).send({ ...BODY, components: [{ component_id: 1 }] });
    expect(archived.body.errors['components.0.component_id']).toBe('"House Rent Allowance" is archived. Choose an active one.');
    const missing = await agent.post(URL).send({ ...BODY, components: [{ component_id: 77 }] });
    expect(missing.body.errors['components.0.component_id']).toMatch(/no longer exists/);
  });

  it('an archived component already in the structure stays allowed when editing', async () => {
    repo.componentsByIds.mockResolvedValue([{ ...CHOICE_OF_HOUSE_RENT, is_active: false }]);
    repo.componentIdsOf.mockResolvedValue([1]);
    expect((await (await signedIn()).put(`${URL}/1`).send({ ...BODY, components: [{ component_id: 1 }] })).status).toBe(200);
  });

  it('archives and restores, and does nothing when it is already in that state', async () => {
    const agent = await signedIn();
    await agent.post(`${URL}/1/archive`);
    expect(repo.setActive).toHaveBeenCalledWith(1, false);
    repo.setActive.mockClear();
    await agent.post(`${URL}/1/restore`);
    expect(repo.setActive).not.toHaveBeenCalled();
  });

  it('refuses to delete a structure that is in use (409 with what uses it) and deletes a free one', async () => {
    repo.usage.mockResolvedValue([{ count: 2, label: 'contracts' }]);
    const agent = await signedIn();
    const refused = await agent.delete(`${URL}/1`);
    expect(refused.status).toBe(409);
    expect(refused.body.message).toContain('is already in use (2 contracts)');
    expect(repo.remove).not.toHaveBeenCalled();
    repo.usage.mockResolvedValue([]);
    expect((await agent.delete(`${URL}/1`)).status).toBe(200);
    expect(repo.remove).toHaveBeenCalledWith(1);
  });
});
