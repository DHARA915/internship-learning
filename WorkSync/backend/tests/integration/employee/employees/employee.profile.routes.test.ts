import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { employeeRepository } from '../../../../src/repositories/employee/employee.employees.repository.js';
import { employeeProfileRepository } from '../../../../src/repositories/employee/employee.profile.repository.js';
import { diffEmployee } from '../../../../src/services/employee/employee.profile.service.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/employee/employee.employees.repository.js', () => ({ employeeRepository: { exists: vi.fn() } }));
vi.mock('../../../../src/repositories/employee/employee.profile.repository.js', () => ({
  employeeProfileRepository: {
    listNotes: vi.fn(), createNote: vi.fn(), deleteNote: vi.fn(), listDocuments: vi.fn(), createDocument: vi.fn(), deleteDocument: vi.fn(),
    addHistory: vi.fn(), listHistory: vi.fn(), tagNames: vi.fn(),
  },
}));
const users = vi.mocked(userRepository);
const employees = vi.mocked(employeeRepository);
const repo = vi.mocked(employeeProfileRepository);
const PDF = Buffer.from('%PDF-1.4\n%test\n');

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

describe('/api/employees/:id profile tabs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
    employees.exists.mockResolvedValue({ id: 3 } as never);
  });

  it('requires sign-in', async () => {
    expect((await request(createApp()).get('/api/employees/3/notes')).status).toBe(401);
  });

  it('adds, lists and deletes notes', async () => {
    const agent = await signedIn();
    expect((await agent.post('/api/employees/3/notes').send({ description: '  ' })).body.errors).toEqual({ description: 'This field is required' });
    repo.createNote.mockResolvedValue({ id: 1, description: 'Hi' } as never);
    expect((await agent.post('/api/employees/3/notes').send({ description: ' Hi ' })).status).toBe(201);
    expect(repo.createNote).toHaveBeenCalledWith(3, 'Hi', { id: 1, name: 'Admin' });
    repo.deleteNote.mockResolvedValue(0);
    expect((await agent.delete('/api/employees/3/notes/9')).status).toBe(404);
    employees.exists.mockResolvedValue(undefined as never);
    expect((await agent.get('/api/employees/99/notes')).status).toBe(404);
  });

  it('uploads documents with a title and checks the file', async () => {
    const agent = await signedIn();
    const noTitle = await agent.post('/api/employees/3/documents').attach('document', PDF, { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(noTitle.status).toBe(422);
    expect(noTitle.body.errors).toEqual({ title: 'This field is required' });
    const fake = await agent.post('/api/employees/3/documents').field('title', 'ID').attach('document', Buffer.from('nope'), { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(fake.body.errors).toEqual({ document: 'Upload a PDF, JPG, PNG or WebP file' });
    repo.createDocument.mockImplementation(async (row) => ({ id: 5, ...row }) as never);
    const response = await agent.post('/api/employees/3/documents').field('title', 'Passport').attach('document', PDF, { filename: 'passport.pdf', contentType: 'application/pdf' });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ title: 'Passport', file_name: 'passport.pdf', mime_type: 'application/pdf' });
    expect(response.body.file_url).toMatch(/^\/uploads\/employee-documents\/[\w-]+\.pdf$/);
    repo.deleteDocument.mockResolvedValue(response.body.file_url);
    expect((await agent.delete('/api/employees/3/documents/5')).body).toEqual({ deleted: 1 });
  });

  it('filters history', async () => {
    const agent = await signedIn();
    repo.listHistory.mockResolvedValue([]);
    await agent.get('/api/employees/3/history?model=Work%20Information&sort=oldest&from=2026-01-01');
    expect(repo.listHistory).toHaveBeenCalledWith(3, expect.objectContaining({ model: 'Work Information', sort: 'oldest', from: '2026-01-01' }));
    expect((await agent.get('/api/employees/3/history?model=Nope')).status).toBe(422);
  });
});

describe('diffEmployee', () => {
  const base = { employee: { first_name: 'Dan', city: null }, work: null, bank: null, tag_ids: [2, 1], summary: { shift: 'Regular Shift' } };
  it('groups changed fields by section and ignores empty ↔ null', () => {
    const after = { ...base, employee: { first_name: 'Daniel', city: '' }, tag_ids: [1, 2], summary: { shift: 'Night Shift' }, bank: { bank_name: 'BoA' } };
    expect(diffEmployee(base as never, after as never)).toEqual([
      ['Personal Information', [{ field: 'First name', old: 'Dan', new: 'Daniel' }]],
      ['Work Information', [{ field: 'Shift', old: 'Regular Shift', new: 'Night Shift' }]],
      ['Bank Information', [{ field: 'Bank name', old: null, new: 'BoA' }]],
    ]);
  });
});
