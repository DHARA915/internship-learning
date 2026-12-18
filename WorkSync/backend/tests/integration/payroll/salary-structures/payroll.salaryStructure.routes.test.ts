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
    list: vi.fn(), findById: vi.fn(), lines: vi.fn(), contractCounts: vi.fn(), componentsByIds: vi.fn(), componentIdsOf: vi.fn(), nameTaken: vi.fn(),
    create: vi.fn(), update: vi.fn(), setActive: vi.fn(), usage: vi.fn(), remove: vi.fn(), contractsOfType: vi.fn(), monthlyContracts: vi.fn(),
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

const STRUCTURE = { id: 1, name: 'Standard Employee', description: null, pay_type: 'monthly' as const, basic_percent: 50, is_active: true, created_at: '2027-02-02T09:00:00Z', updated_at: '2027-02-02T09:00:00Z' };
const LINE = { structure_id: 1, component_active: true };
const LINES = [
  { ...LINE, component_id: 1, name: 'House Rent Allowance', kind: 'allowance' as const, calc_type: 'percent_of_basic' as const, value: 40 },
  { ...LINE, component_id: 2, name: 'Special Allowance', kind: 'allowance' as const, calc_type: 'fixed' as const, value: 300 },
  { ...LINE, component_id: 3, name: 'Pension Contribution', kind: 'deduction' as const, calc_type: 'percent_of_basic' as const, value: 12 },
  { ...LINE, component_id: 4, name: 'Payroll Tax', kind: 'deduction' as const, calc_type: 'fixed' as const, value: 120 },
];
const CHOICES = LINES.map((line) => ({ id: line.component_id, name: line.name, kind: line.kind, calc_type: line.calc_type, value: line.value, is_active: true }));
const BODY = { name: 'Standard Employee', basic_percent: 50, component_ids: [1, 3] };

beforeEach(() => {
  vi.clearAllMocks();
  repo.list.mockResolvedValue([STRUCTURE]);
  repo.findById.mockResolvedValue(STRUCTURE);
  repo.lines.mockResolvedValue(LINES);
  repo.contractCounts.mockResolvedValue(new Map([[1, 31]]));
  repo.componentsByIds.mockResolvedValue(CHOICES);
  repo.componentIdsOf.mockResolvedValue([]);
  repo.nameTaken.mockResolvedValue(false);
  repo.create.mockResolvedValue(1);
  repo.usage.mockResolvedValue([]);
  repo.contractsOfType.mockResolvedValue(0);
  repo.monthlyContracts.mockResolvedValue([]);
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
  it('the list counts the components, the allowances, the deductions and the contracts that use it (no sample amounts)', async () => {
    const res = await (await signedIn()).get(URL);
    expect(res.body.data[0]).toEqual({ ...STRUCTURE, contract_count: 31, component_count: 4, allowance_count: 2, deduction_count: 2, employer_count: 0 });
  });

  it('the details give each component with its rule, and what uses the structure', async () => {
    repo.usage.mockResolvedValue([{ count: 2, label: 'contracts' }, { count: 0, label: 'payslips' }]);
    const res = await (await signedIn()).get(`${URL}/1`);
    expect(res.body.lines[0]).toMatchObject({ name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40 });
    expect(res.body.used_in).toEqual([{ count: 2, label: 'contracts' }]);
    expect(res.body).not.toHaveProperty('totals');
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
  it('creates with a trimmed name and its components (each once), and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn()).post(URL).send({ name: '  Standard Employee  ', description: '  Everyone  ', basic_percent: 50, component_ids: ['1', 3, 1] });
    expect(res.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith({ name: 'Standard Employee', description: 'Everyone', pay_type: 'monthly', basic_percent: 50, is_active: true, component_ids: [1, 3] }, 5);
    expect(publish).toHaveBeenCalledWith('payroll');
  });

  it('saves the Active switch: a structure can be made inactive in the form, and is active when it is not sent', async () => {
    const agent = await signedIn();
    await agent.put(`${URL}/1`).send({ ...BODY, is_active: false });
    expect(repo.update).toHaveBeenCalledWith(1, expect.objectContaining({ is_active: false }));
    await agent.post(URL).send({ ...BODY, is_active: false });
    expect(repo.create).toHaveBeenLastCalledWith(expect.objectContaining({ is_active: false }), 5);
    expect((await agent.post(URL).send({ ...BODY, is_active: 'maybe' })).body.errors.is_active).toBe('Choose Active or Inactive');
  });

  it('a structure with no components is allowed (basic and Special Allowance only)', async () => {
    expect((await (await signedIn()).post(URL).send({ name: 'Basic only', basic_percent: 50 })).status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ component_ids: [] }), 5);
  });

  it('asks for the name, under the name field', async () => {
    const res = await (await signedIn()).post(URL).send({ name: '  ', component_ids: [] });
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
    expect(repo.update).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Standard Employee', component_ids: [1, 3] }));
  });

  it('refuses a component that is gone, or archived and not already in the structure', async () => {
    const agent = await signedIn();
    repo.componentsByIds.mockResolvedValue([]);
    expect((await agent.post(URL).send({ ...BODY, component_ids: [77] })).body.errors.component_ids).toMatch(/no longer exists/);
    repo.componentsByIds.mockResolvedValue([{ ...CHOICES[0]!, is_active: false }]);
    expect((await agent.post(URL).send({ ...BODY, component_ids: [1] })).body.errors.component_ids).toBe('"House Rent Allowance" is archived. Choose active ones.');
  });

  it('an archived component already in the structure stays allowed when editing', async () => {
    repo.componentsByIds.mockResolvedValue([{ ...CHOICES[0]!, is_active: false }]);
    repo.componentIdsOf.mockResolvedValue([1]);
    expect((await (await signedIn()).put(`${URL}/1`).send({ ...BODY, component_ids: [1] })).status).toBe(200);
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
    expect(refused.body.message).toContain('Make it inactive instead');
    expect(repo.remove).not.toHaveBeenCalled();
    repo.usage.mockResolvedValue([]);
    expect((await agent.delete(`${URL}/1`)).status).toBe(200);
    expect(repo.remove).toHaveBeenCalledWith(1);
  });
});

describe('Payroll salary structures: annual CTC rules', () => {
  const EMPLOYER = { id: 5, name: 'Employer PF', kind: 'employer_contribution' as const, calc_type: 'percent_of_basic' as const, value: 12, is_active: true };

  it('a monthly structure needs the basic percent, between 0 and 100', async () => {
    const agent = await signedIn();
    expect((await agent.post(URL).send({ name: 'No basic', component_ids: [] })).body.errors.basic_percent).toMatch(/percent of the monthly CTC/);
    expect((await agent.post(URL).send({ name: 'Too much', basic_percent: 120, component_ids: [] })).body.errors.basic_percent).toMatch(/at most 100/);
  });

  it('an hourly structure has no basic percent and takes no employer contribution or % of CTC component', async () => {
    const agent = await signedIn();
    repo.componentsByIds.mockResolvedValue([EMPLOYER]);
    const refused = await agent.post(URL).send({ name: 'Hourly', pay_type: 'hourly', component_ids: [5] });
    expect(refused.status).toBe(422);
    expect(refused.body.errors.component_ids).toMatch(/cannot be used in an Hourly structure/);
    repo.componentsByIds.mockResolvedValue([CHOICES[0]!]);
    const saved = await agent.post(URL).send({ name: 'Hourly', pay_type: 'hourly', basic_percent: 40, component_ids: [1] });
    expect(saved.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ pay_type: 'hourly', basic_percent: null }), expect.anything());
  });

  it('refuses percent rules that can never fit in the CTC (basic 50% + 40% of basic + 12% of basic + 40% of CTC is over 100%)', async () => {
    repo.componentsByIds.mockResolvedValue([CHOICES[0]!, EMPLOYER, { id: 6, name: 'Big', kind: 'allowance', calc_type: 'percent_of_ctc', value: 40, is_active: true }]);
    const res = await (await signedIn()).post(URL).send({ ...BODY, component_ids: [1, 5, 6] });
    expect(res.status).toBe(422);
    expect(res.body.errors.component_ids).toMatch(/within 100%/);
  });

  it('the pay type cannot change while contracts of the other type use the structure', async () => {
    repo.contractsOfType.mockResolvedValue(3);
    const res = await (await signedIn()).put(`${URL}/1`).send({ ...BODY, pay_type: 'hourly' });
    expect(res.status).toBe(422);
    expect(res.body.errors.pay_type).toMatch(/3 monthly contracts use this structure/);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('previews the split of an annual CTC by a saved structure: 600,000 → monthly 50,000, basic 25,000', async () => {
    const res = await (await signedIn()).post(`${URL}/preview`).send({ annual_ctc: 600000, structure_id: 1 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ monthly_ctc: 50000, basic: 25000, problem: null });
    expect(res.body.gross + res.body.employer_contributions).toBe(50000);
  });

  it('previews an unsaved structure from the basic percent and chosen components, and says when it does not fit', async () => {
    repo.componentsByIds.mockResolvedValue([{ id: 9, name: 'Huge', kind: 'allowance', calc_type: 'fixed', value: 90000, is_active: true }]);
    const res = await (await signedIn()).post(`${URL}/preview`).send({ annual_ctc: 600000, basic_percent: 50, component_ids: [9] });
    expect(res.body.problem).toMatch(/more than the monthly CTC/);
  });

  it('the preview needs a CTC and a permission that reads structures or edits contracts', async () => {
    expect((await (await signedIn()).post(`${URL}/preview`).send({ structure_id: 1 })).status).toBe(422);
    expect((await (await signedIn('payroll.payslip.view')).post(`${URL}/preview`).send({ annual_ctc: 1000, structure_id: 1 })).status).toBe(403);
    expect((await (await signedIn('payroll.contract.create')).post(`${URL}/preview`).send({ annual_ctc: 1000, structure_id: 1 })).status).toBe(200);
  });

  it('refuses an edit that would leave a Monthly contract with a negative Special Allowance, naming the contract', async () => {
    repo.monthlyContracts.mockResolvedValue([{ contract_name: 'Mia — Standard', annual_ctc: 96000 }]);
    repo.componentsByIds.mockResolvedValue([{ id: 8, name: 'Big', kind: 'allowance', calc_type: 'fixed', value: 9000, is_active: true }]);
    const res = await (await signedIn()).put(`${URL}/1`).send({ ...BODY, component_ids: [8] });
    expect(res.status).toBe(422);
    expect(res.body.errors.component_ids).toMatch(/"Mia — Standard"/);
    expect(repo.update).not.toHaveBeenCalled();
  });
});
