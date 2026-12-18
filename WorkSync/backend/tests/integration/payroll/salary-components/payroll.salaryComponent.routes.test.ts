import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { salaryComponentRepository } from '../../../../src/repositories/payroll/payroll.salaryComponent.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { salaryStructureRepository } from '../../../../src/repositories/payroll/payroll.salaryStructure.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/payroll/payroll.salaryComponent.repository.js', () => ({
  salaryComponentRepository: { list: vi.fn(), findById: vi.fn(), nameTaken: vi.fn(), create: vi.fn(), update: vi.fn(), setActive: vi.fn(), usage: vi.fn(), remove: vi.fn() },
}));

vi.mock('../../../../src/repositories/payroll/payroll.salaryStructure.repository.js', () => ({
  salaryStructureRepository: { idsWithComponent: vi.fn(async () => [4]), findById: vi.fn(), lines: vi.fn(), monthlyContracts: vi.fn() },
}));
const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(salaryComponentRepository);
const structures = vi.mocked(salaryStructureRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const URL = '/api/payroll/salary-components';

/** Signs in as someone holding exactly these keys (none given = Super Admin). */
async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}

const ROW = {
  id: 1, name: 'House Rent Allowance', kind: 'allowance' as const, calc_type: 'percent_of_basic' as const, value: 40,
  description: null, is_active: true, created_at: '2027-02-01T09:00:00Z', updated_at: '2027-02-01T09:00:00Z',
};
const BODY = { name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40 };
const key = (action: string) => `payroll.salary_component.${action}`;

beforeEach(() => {
  vi.clearAllMocks();
  repo.list.mockResolvedValue([ROW]);
  repo.findById.mockResolvedValue(ROW);
  repo.nameTaken.mockResolvedValue(false);
  repo.create.mockResolvedValue(1);
  repo.usage.mockResolvedValue([]);
});

describe('Payroll allowances and deductions: who may do what', () => {
  it('the view key reads the list; another feature\'s key gets 403', async () => {
    expect((await (await signedIn(key('view'))).get(URL)).body.data).toEqual([ROW]);
    expect((await (await signedIn()).get(URL)).status).toBe(200);
    expect((await (await signedIn('payroll.contract.view')).get(URL)).status).toBe(403);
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

describe('Payroll allowances and deductions: rules', () => {
  it('lists one tab and passes the filters on', async () => {
    await (await signedIn()).get(`${URL}?kind=deduction&active=false&search=tax`);
    expect(repo.list).toHaveBeenCalledWith(expect.objectContaining({ kind: 'deduction', active: 'false', search: 'tax' }));
  });

  it('creates with a trimmed name and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn()).post(URL).send({ ...BODY, name: '  House Rent  ', description: '  40% of basic  ' });
    expect(res.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'House Rent', description: '40% of basic' }), 5);
    expect(publish).toHaveBeenCalledWith('payroll');
  });

  it('refuses an empty name, a bad type and a bad calculation, under their fields', async () => {
    const agent = await signedIn();
    const res = await agent.post(URL).send({ name: ' ', kind: 'bonus', calc_type: 'hourly', value: 5 });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.errors).sort()).toEqual(['calc_type', 'kind', 'name']);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('a fixed amount cannot be negative; a percent must be above 0 and at most 100', async () => {
    const agent = await signedIn();
    expect((await agent.post(URL).send({ ...BODY, calc_type: 'fixed', value: -1 })).body.errors.value).toBe('The value cannot be negative');
    expect((await agent.post(URL).send({ ...BODY, calc_type: 'fixed', value: 0 })).status).toBe(201);
    expect((await agent.post(URL).send({ ...BODY, value: 0 })).body.errors.value).toBe('A percent must be above 0 and at most 100');
    expect((await agent.post(URL).send({ ...BODY, value: 100.5 })).body.errors.value).toBe('A percent must be above 0 and at most 100');
    expect((await agent.post(URL).send({ ...BODY, value: 12.345 })).body.errors.value).toBe('Use at most 2 decimals');
    expect((await agent.post(URL).send({ ...BODY, value: 100 })).status).toBe(201);
  });

  it('refuses a name that exists in the same kind (409) and says what to do', async () => {
    repo.nameTaken.mockResolvedValue(true);
    const res = await (await signedIn()).post(URL).send({ ...BODY, name: 'house rent allowance' });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('An allowance named "house rent allowance" already exists. Edit it, or use another name.');
    expect(repo.nameTaken).toHaveBeenCalledWith('allowance', 'house rent allowance', undefined);
  });

  it('editing checks the name against the other rows only, and keeps the type when it is not sent', async () => {
    await (await signedIn()).put(`${URL}/1`).send({ name: 'HRA', calc_type: 'fixed', value: 2500 });
    expect(repo.nameTaken).toHaveBeenCalledWith('allowance', 'HRA', 1);
    expect(repo.update).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'HRA', kind: 'allowance', calc_type: 'fixed', value: 2500 }));
  });

  it('the type cannot be changed after creation', async () => {
    const res = await (await signedIn()).put(`${URL}/1`).send({ ...BODY, kind: 'deduction' });
    expect(res.status).toBe(422);
    expect(res.body.errors.kind).toBe("The type can't be changed after it is created. Add a new one instead.");
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('archives and restores, and does nothing when it is already in that state', async () => {
    const agent = await signedIn();
    await agent.post(`${URL}/1/archive`);
    expect(repo.setActive).toHaveBeenCalledWith(1, false);
    repo.setActive.mockClear();
    await agent.post(`${URL}/1/restore`);
    expect(repo.setActive).not.toHaveBeenCalled();
    repo.findById.mockResolvedValue({ ...ROW, is_active: false });
    await agent.post(`${URL}/1/restore`);
    expect(repo.setActive).toHaveBeenCalledWith(1, true);
  });

  it('answers 404 for a row that is gone', async () => {
    repo.findById.mockResolvedValue(undefined);
    const agent = await signedIn();
    expect((await agent.get(`${URL}/9`)).status).toBe(404);
    expect((await agent.put(`${URL}/9`).send(BODY)).status).toBe(404);
    expect((await agent.delete(`${URL}/9`)).status).toBe(404);
    expect((await agent.get(`${URL}/abc`)).status).toBe(404);
  });

  it('refuses to delete a row that is in use (409 with what uses it) and deletes a free one', async () => {
    repo.usage.mockResolvedValue([{ count: 2, label: 'salary structures' }]);
    const agent = await signedIn();
    const refused = await agent.delete(`${URL}/1`);
    expect(refused.status).toBe(409);
    expect(refused.body.message).toContain('is already in use (2 salary structures)');
    expect(repo.remove).not.toHaveBeenCalled();
    repo.usage.mockResolvedValue([]);
    expect((await agent.delete(`${URL}/1`)).status).toBe(200);
    expect(repo.remove).toHaveBeenCalledWith(1);
  });

  it('the details show where a component is used', async () => {
    repo.usage.mockResolvedValue([{ count: 1, label: 'salary structure' }, { count: 0, label: 'contracts' }]);
    const res = await (await signedIn()).get(`${URL}/1`);
    expect(res.body.used_in).toEqual([{ count: 1, label: 'salary structure' }]);
  });

  it('accepts a "% of CTC" rule, and keeps the percent between 0 and 100', async () => {
    const agent = await signedIn();
    expect((await agent.post(URL).send({ name: 'Performance Allowance', kind: 'allowance', calc_type: 'percent_of_ctc', value: 5 })).status).toBe(201);
    expect((await agent.post(URL).send({ name: 'Too much', kind: 'allowance', calc_type: 'percent_of_ctc', value: 150 })).body.errors.value).toMatch(/at most 100/);
  });

  it('keeps "Special Allowance" for the balancing line of every payslip', async () => {
    const res = await (await signedIn()).post(URL).send({ name: 'special allowance', kind: 'allowance', calc_type: 'fixed', value: 300 });
    expect(res.status).toBe(422);
    expect(res.body.errors.name).toMatch(/balancing line/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses raising an allowance when a Monthly contract using it would be left with a negative Special Allowance', async () => {
    repo.findById.mockResolvedValue({ ...ROW, kind: 'allowance', calc_type: 'fixed', value: 1000 });
    structures.findById.mockResolvedValue({ id: 4, name: 'Standard', description: null, pay_type: 'monthly', basic_percent: 50, is_active: true, created_at: '', updated_at: '' });
    structures.lines.mockResolvedValue([{ structure_id: 4, component_id: 1, name: ROW.name, kind: 'allowance', calc_type: 'fixed', value: 1000, component_active: true }]);
    structures.monthlyContracts.mockResolvedValue([{ contract_name: 'Mia — Standard', annual_ctc: 24000 }]);
    const res = await (await signedIn()).put(`${URL}/1`).send({ name: ROW.name, kind: 'allowance', calc_type: 'fixed', value: 5000 });
    expect(res.status).toBe(422);
    expect(res.body.errors.value).toMatch(/"Mia — Standard"/);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('has no employer contribution kind: only Allowance and Deduction', async () => {
    const res = await (await signedIn()).post(URL).send({ name: 'Employer PF', kind: 'employer_contribution', calc_type: 'percent_of_basic', value: 12 });
    expect(res.status).toBe(422);
    expect(res.body.errors.kind).toMatch(/Allowance or Deduction/);
  });
});
