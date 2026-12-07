/* eslint-disable no-console */
/**
 * Cloud storage helper.
 *   npm run storage:check                      → writes, reads and deletes a test file to prove the bucket settings work
 *   npm run storage:migrate                    → uploads everything in backend/uploads to the bucket (safe to repeat)
 *   npm run storage:migrate -- --delete-local  → …and removes each local file once it is in the bucket
 */
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../src/config/env.js';
import { UPLOAD_ROOT } from '../src/config/uploads.js';
import { deleteStored, existsInBucket, isCloud, keyOf, putKey, readStored } from '../src/utils/storage.js';

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

async function check() {
  const key = `_check/${Date.now()}.txt`;
  const body = Buffer.from('worksync storage check');
  await putKey(key, body);
  const got = await readStored(key);
  const chunks: Buffer[] = [];
  for await (const c of got!.body) chunks.push(Buffer.from(c));
  const same = Buffer.concat(chunks).toString() === body.toString();
  await deleteStored(`/uploads/${key}`);
  console.log(same ? `OK: wrote, read and deleted a test file in bucket "${env.S3_BUCKET}".` : 'FAILED: the file read back differs.');
  process.exit(same ? 0 : 1);
}

async function migrate(deleteLocal: boolean) {
  const files = walk(UPLOAD_ROOT);
  let sent = 0, skipped = 0, failed = 0;
  for (const file of files) {
    const key = keyOf(file);
    if (!key || path.basename(file).startsWith('.')) continue;
    try {
      if (await existsInBucket(key)) skipped++;
      else { await putKey(key, fs.readFileSync(file)); sent++; }
      if (deleteLocal) fs.rmSync(file, { force: true });
    } catch (err) {
      failed++;
      console.error(`FAILED ${key}: ${(err as Error).message}`);
    }
  }
  console.log(`${files.length} file(s): ${sent} uploaded, ${skipped} already in the bucket, ${failed} failed.${deleteLocal ? ' Local copies of the successful files were removed.' : ''}`);
  process.exit(failed ? 1 : 0);
}

if (!isCloud()) {
  console.error('Set STORAGE_DRIVER=s3 and the S3_* values in backend/.env first (see .env.example).');
  process.exit(1);
}
const cmd = process.argv[2];
if (cmd === 'check') await check();
else if (cmd === 'migrate') await migrate(process.argv.includes('--delete-local'));
else { console.error('Usage: tsx scripts/storage.ts check | migrate [--delete-local]'); process.exit(1); }
