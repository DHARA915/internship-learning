import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { UPLOAD_ROOT } from '../../../../src/config/uploads.js';
import { uploadPathOf } from '../../../../src/middlewares/uploadAccess.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { uploadRepository } from '../../../../src/repositories/access/access.upload.repository.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async (ids: number[], ctx: { employeeId: number }) => ids.every((id) => id === ctx.employeeId)), applyEmployeeScope: vi.fn() }));
vi.mock('../../../../src/repositories/access/access.upload.repository.js', () => ({ uploadRepository: { contractOwner: vi.fn(), documentOwner: vi.fn() } }));

const users = vi.mocked(userRepository);
const FILE = 'access-test.pdf';
const written = ['contracts', 'employees', 'left-over'].map((folder) => path.join(UPLOAD_ROOT, folder, FILE));

beforeAll(() => { for (const file of written) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, '%PDF-1.4 private'); } });
afterAll(() => { for (const file of written) fs.rmSync(file, { force: true }); fs.rmSync(path.join(UPLOAD_ROOT, 'left-over'), { recursive: true, force: true }); });

/** Signs in as employee 9, who may see only their own contract. The contract file belongs to employee 3. */
async function signedIn() {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  vi.mocked(accessRepository).expand.mockResolvedValue({ roles: [{ id: 2, key: 'employee', name: 'Employee', grants_all: false }], grants: [{ role_id: 2, key: 'payroll.contract.view', scope: 'own' }], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

describe('uploaded files', () => {
  beforeEach(() => { vi.mocked(uploadRepository.contractOwner).mockImplementation(async (url) => (url === `/uploads/contracts/${FILE}` ? 3 : undefined)); });

  it("refuses someone else's contract however its address is written", async () => {
    const agent = await signedIn();
    expect((await agent.get(`/uploads/contracts/${FILE}`)).status).toBe(403);
    for (const address of [`/uploads/%63ontracts/${FILE}`, `/uploads//contracts/${FILE}`, `/uploads/.%2Fcontracts/${FILE}`, `/uploads/contracts%2F${FILE}`, `/uploads/employees/..%2Fcontracts%2F${FILE}`, `/uploads/employees/..%5Ccontracts%5C${FILE}`, `/uploads/CONTRACTS/${FILE}`, `/uploads/%2563ontracts/${FILE}`]) {
      const answer = await agent.get(address);
      expect([403, 404], address).toContain(answer.status);
      expect(answer.text ?? '', address).not.toContain('private');
    }
  });

  it('gives the file to its owner, and photos to everyone who is signed in', async () => {
    vi.mocked(uploadRepository.contractOwner).mockResolvedValue(9);
    const agent = await signedIn();
    expect((await agent.get(`/uploads/contracts/${FILE}`)).status).toBe(200);
    expect((await agent.get(`/uploads/employees/${FILE}`)).status).toBe(200);
    expect((await request(createApp()).get(`/uploads/employees/${FILE}`)).status).toBe(401);
  });

  it('does not serve a folder that has no rule', async () => {
    expect((await (await signedIn()).get(`/uploads/left-over/${FILE}`)).status).toBe(404);
  });

  it('knows one spelling of a file only', () => {
    expect(uploadPathOf('/contracts/a-1.pdf')).toBe('/contracts/a-1.pdf');
    expect(uploadPathOf('/%63ontracts/a.pdf')).toBe('/contracts/a.pdf');
    for (const spelling of ['/', '/contracts', '/contracts/', '//contracts/a.pdf', '/./contracts/a.pdf', '/contracts/../employees/a.pdf', '/contracts/.env', '/contracts\\a.pdf', '/contracts/a.pdf/', '/Contracts/a.pdf', '/contracts/a%00.pdf', '/%E0%A4%A']) expect(uploadPathOf(spelling), spelling).toBeNull();
  });
});
