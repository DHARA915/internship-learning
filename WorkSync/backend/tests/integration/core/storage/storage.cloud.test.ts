import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { STAGING_ROOT, UPLOAD_ROOT } from '../../../../src/config/uploads.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { employeeRepository } from '../../../../src/repositories/employee/employee.employees.repository.js';
import { employeeProfileRepository } from '../../../../src/repositories/employee/employee.profile.repository.js';
import { uploadRepository } from '../../../../src/repositories/access/access.upload.repository.js';
import { adminUser } from '../../../fixtures/users.js';
import { logger } from '../../../../src/config/logger.js';
import { readStored } from '../../../../src/utils/storage.js';

/** The same routes with STORAGE_DRIVER=s3 and a fake bucket: uploads leave the disk, files are served back from the bucket. */
const bucket = new Map<string, Buffer>();
const log: string[] = [];
const fake = vi.hoisted(() => ({ config: {} as Record<string, unknown>, refuse: null as Error | null }));

vi.mock('@aws-sdk/client-s3', () => {
  const cmd = (name: string) => class { input: Record<string, unknown>; name = name; constructor(input: Record<string, unknown>) { this.input = input; } };
  return {
    S3Client: class {
      constructor(config: Record<string, unknown>) { fake.config = config; }
      async send(item: { name: string; input: Record<string, unknown> }) {
        const key = item.input.Key as string;
        log.push(`${item.name} ${key}`);
        if (fake.refuse) throw fake.refuse;
        if (item.name === 'PutObjectCommand') bucket.set(key, item.input.Body as Buffer);
        if (item.name === 'DeleteObjectCommand') bucket.delete(key);
        if (item.name === 'GetObjectCommand') {
          const buffer = bucket.get(key);
          if (!buffer) throw Object.assign(new Error('missing'), { name: 'NoSuchKey' });
          return { Body: Readable.from([buffer]), ContentType: 'application/pdf', ContentLength: buffer.length };
        }
        return {};
      }
    },
    PutObjectCommand: cmd('PutObjectCommand'), DeleteObjectCommand: cmd('DeleteObjectCommand'), CopyObjectCommand: cmd('CopyObjectCommand'),
    GetObjectCommand: cmd('GetObjectCommand'), HeadObjectCommand: cmd('HeadObjectCommand'),
  };
});
vi.mock('../../../../src/config/env.js', async (orig) => {
  const mod = await orig<{ env: Record<string, unknown> }>();
  return { ...mod, env: { ...mod.env, STORAGE_DRIVER: 's3', S3_ENDPOINT: 'https://s3.example.test', S3_BUCKET: 'bkt', S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's' } };
});
vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.upload.repository.js', () => ({ uploadRepository: { contractOwner: vi.fn(), documentOwner: vi.fn() } }));
vi.mock('../../../../src/repositories/employee/employee.employees.repository.js', () => ({ employeeRepository: { exists: vi.fn() } }));
vi.mock('../../../../src/repositories/employee/employee.profile.repository.js', () => ({
  employeeProfileRepository: { listDocuments: vi.fn(), createDocument: vi.fn(), deleteDocument: vi.fn(), addHistory: vi.fn(), listHistory: vi.fn(), tagNames: vi.fn() },
}));

const PDF = Buffer.from('%PDF-1.4\n%cloud test\n');

describe('cloud storage (STORAGE_DRIVER=s3)', () => {
  beforeEach(() => {
    vi.clearAllMocks(); bucket.clear(); log.length = 0; fake.refuse = null;
    vi.mocked(userRepository.findByLogin).mockResolvedValue(adminUser());
    vi.mocked(userRepository.findById).mockResolvedValue(adminUser());
    vi.mocked(employeeRepository.exists).mockResolvedValue({ id: 3 } as never);
  });

  it('stores an upload in the bucket (not on disk), serves it to signed-in users, and deletes it', async () => {
    const agent = request.agent(createApp());
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
    vi.mocked(employeeProfileRepository.createDocument).mockImplementation(async (row) => ({ id: 5, ...row }) as never);
    const response = await agent.post('/api/employees/3/documents').field('title', 'Passport').attach('document', PDF, { filename: 'p.pdf', contentType: 'application/pdf' });
    expect(response.status).toBe(201);
    const url: string = response.body.file_url;
    const key = url.replace('/uploads/', '');
    expect(bucket.get(key)?.equals(PDF)).toBe(true);
    expect(fs.existsSync(path.join(UPLOAD_ROOT, ...key.split('/')))).toBe(false);
    // The temp staging folder is empty again once the file is in the bucket.
    const staged = path.join(STAGING_ROOT, key.split('/')[0]!);
    expect(fs.existsSync(staged) ? fs.readdirSync(staged) : []).toEqual([]);

    vi.mocked(uploadRepository.documentOwner).mockResolvedValue(3);
    const got = await agent.get(url);
    expect(got.status).toBe(200);
    expect(got.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(got.body).equals(PDF) || got.text === PDF.toString()).toBe(true);
    expect((await request(createApp()).get(url)).status).toBe(401);

    vi.mocked(employeeProfileRepository.deleteDocument).mockResolvedValue(url as never);
    expect((await agent.delete('/api/employees/3/documents/5')).status).toBe(200);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(bucket.has(key)).toBe(false);
  });

  it('sends no checksum headers of its own: Backblaze B2 and Cloudflare R2 have refused them, and then nothing is saved', async () => {
    await readStored('employees/none.jpg');
    expect(fake.config).toMatchObject({ requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED' });
  });

  it('a bucket that refuses the file: the person is told it was not saved, nothing stays behind, and the reason is in the server log', async () => {
    const logged = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const agent = request.agent(createApp());
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
    fake.refuse = new Error('The specified bucket does not exist');
    const response = await agent.post('/api/employees/3/documents').field('title', 'Passport').attach('document', PDF, { filename: 'p.pdf', contentType: 'application/pdf' });
    expect(response.status).toBe(422);
    expect(response.body.errors.document).toBe('The file could not be saved. Please try again');
    expect(employeeProfileRepository.createDocument).not.toHaveBeenCalled();
    const staged = path.join(STAGING_ROOT, 'employee-documents');
    expect(fs.existsSync(staged) ? fs.readdirSync(staged) : []).toEqual([]);
    expect(logged).toHaveBeenCalledWith({ err: fake.refuse }, expect.stringContaining('S3_*'));
    logged.mockRestore();
  });

  it('answers 404 for a file that is in neither place', async () => {
    const agent = request.agent(createApp());
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
    expect((await agent.get('/uploads/employees/none.jpg')).status).toBe(404);
  });
});
