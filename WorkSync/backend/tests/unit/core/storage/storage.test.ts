import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sent: { name: string; input: Record<string, unknown> }[] = [];
let getResult: () => unknown = () => { throw Object.assign(new Error('missing'), { name: 'NoSuchKey' }); };

vi.mock('@aws-sdk/client-s3', () => {
  const cmd = (name: string) => class { input: Record<string, unknown>; constructor(input: Record<string, unknown>) { this.input = input; (this as { name?: string }).name = name; } };
  return {
    S3Client: class { async send(item: { input: Record<string, unknown>; name: string }) { sent.push({ name: item.name, input: item.input }); return item.name === 'GetObjectCommand' ? getResult() : {}; } },
    PutObjectCommand: cmd('PutObjectCommand'), DeleteObjectCommand: cmd('DeleteObjectCommand'), CopyObjectCommand: cmd('CopyObjectCommand'),
    GetObjectCommand: cmd('GetObjectCommand'), HeadObjectCommand: cmd('HeadObjectCommand'),
  };
});
vi.mock('../../../../src/config/logger.js', () => ({ logger: { warn: vi.fn() } }));
vi.mock('../../../../src/config/env.js', () => ({
  env: { STORAGE_DRIVER: 's3', S3_ENDPOINT: 'https://s3.example.test', S3_REGION: 'auto', S3_BUCKET: 'bkt', S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's', NODE_ENV: 'test' },
}));

const { UPLOAD_ROOT, STAGING_ROOT } = await import('../../../../src/config/uploads.js');
const storage = await import('../../../../src/utils/storage.js');

describe('cloud storage', () => {
  const dir = path.join(UPLOAD_ROOT, '_storage-test');
  beforeEach(() => { sent.length = 0; fs.mkdirSync(dir, { recursive: true }); });

  it('maps URLs and paths to bucket keys and rejects anything outside uploads', () => {
    expect(storage.keyOf('/uploads/employees/a.jpg')).toBe('employees/a.jpg');
    expect(storage.keyOf(path.join(UPLOAD_ROOT, 'policies', 'b.pdf'))).toBe('policies/b.pdf');
    expect(storage.keyOf(path.join(STAGING_ROOT, 'policies', 'b.pdf'))).toBe('policies/b.pdf');
    expect(storage.keyOf('/uploads/../secret')).toBeNull();
    expect(storage.keyOf(path.join(os.tmpdir(), 'x.pdf'))).toBeNull();
  });

  it('deletes a discarded staged upload from the temp folder', async () => {
    const staged = path.join(STAGING_ROOT, '_storage-test');
    fs.mkdirSync(staged, { recursive: true });
    const file = path.join(staged, 'd.pdf'); fs.writeFileSync(file, '%PDF-1.4 test');
    await storage.deleteStored(file);
    expect(fs.existsSync(file)).toBe(false);
    fs.rmSync(staged, { recursive: true, force: true });
  });

  it('moves a staged file to the bucket and removes the local copy', async () => {
    const file = path.join(dir, 'a.pdf'); fs.writeFileSync(file, '%PDF-1.4 test');
    await storage.storeFile(file);
    expect(sent[0]!.name).toBe('PutObjectCommand');
    expect(sent[0]!.input).toMatchObject({ Bucket: 'bkt', Key: '_storage-test/a.pdf', ContentType: 'application/pdf' });
    expect(fs.existsSync(file)).toBe(false);
  });

  it('deletes from disk and the bucket', async () => {
    const file = path.join(dir, 'b.jpg'); fs.writeFileSync(file, 'x');
    await storage.deleteStored('/uploads/_storage-test/b.jpg');
    expect(fs.existsSync(file)).toBe(false);
    expect(sent.map((value) => value.name)).toEqual(['DeleteObjectCommand']);
  });

  it('copies a file that only lives in the bucket with a server-side copy', async () => {
    expect(await storage.copyStored('/uploads/_storage-test/gone.pdf', '/uploads/_storage-test/copy.pdf')).toBe(true);
    expect(sent[0]!.name).toBe('CopyObjectCommand');
    expect(sent[0]!.input).toMatchObject({ Key: '_storage-test/copy.pdf', CopySource: 'bkt/_storage-test/gone.pdf' });
  });

  it('reads a bucket file, and returns null when it is missing', async () => {
    expect(await storage.readStored('_storage-test/none.pdf')).toBeNull();
    getResult = () => ({ Body: Readable.from(['abc']), ContentType: 'application/pdf', ContentLength: 3 });
    const storedObject = await storage.readStored('_storage-test/some.pdf');
    expect(storedObject).toMatchObject({ contentType: 'application/pdf', length: 3 });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
