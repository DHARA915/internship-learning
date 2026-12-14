import { describe, expect, it } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';
import { httpClient } from '@/services/http/httpClient';
import { ApiError } from '@/services/http/apiError';

/** Swaps the instance's adapter for one call so no real network request is made. */
const withAdapter = async <T>(adapter: NonNullable<InternalAxiosRequestConfig['adapter']>, run: () => Promise<T>) => {
  const original = httpClient.defaults.adapter;
  httpClient.defaults.adapter = adapter;
  try {
    return await run();
  } finally {
    httpClient.defaults.adapter = original;
  }
};

describe('httpClient', () => {
  it('gives a plain JSON request its ordinary 20s timeout', async () => {
    let seenTimeout: number | undefined;
    await withAdapter(
      (config) => { seenTimeout = config.timeout; return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config }); },
      () => httpClient.get('/whatever'),
    );
    expect(seenTimeout).toBe(20_000);
  });

  it('gives a file upload (FormData body) a longer timeout automatically', async () => {
    let seenTimeout: number | undefined;
    await withAdapter(
      (config) => { seenTimeout = config.timeout; return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config }); },
      () => httpClient.post('/whatever', new FormData(), { headers: { 'Content-Type': 'multipart/form-data' } }),
    );
    expect(seenTimeout).toBe(120_000);
  });

  it('keeps an explicit per-call timeout instead of overriding it for a file upload', async () => {
    let seenTimeout: number | undefined;
    await withAdapter(
      (config) => { seenTimeout = config.timeout; return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config }); },
      () => httpClient.post('/whatever', new FormData(), { timeout: 5_000 }),
    );
    expect(seenTimeout).toBe(5_000);
  });

  it('blames a cancelled/timed-out request on the wait, not "your connection"', async () => {
    const error = await withAdapter(
      () => { const err = Object.assign(new Error('timeout of 20000ms exceeded'), { code: 'ECONNABORTED' }); return Promise.reject(err); },
      () => httpClient.get('/whatever').catch((caught: unknown) => caught),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toMatch(/taking longer than expected/i);
  });

  it('reports a true connection failure as a network error, not the generic fallback', async () => {
    const error = await withAdapter(
      () => Promise.reject(new Error('getaddrinfo ENOTFOUND')),
      () => httpClient.get('/whatever').catch((caught: unknown) => caught),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toMatch(/network error/i);
  });

  it('passes through the server\'s own message for a response error, never a generic one', async () => {
    const error = await withAdapter(
      (config) => Promise.reject({
        response: { status: 409, data: { message: 'This recruitment\'s job is not published, so it is not accepting candidates. Publish the job first.' }, statusText: 'Conflict', headers: {}, config },
        config, isAxiosError: true,
      }),
      () => httpClient.post('/whatever', {}).catch((caught: unknown) => caught),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('This recruitment\'s job is not published, so it is not accepting candidates. Publish the job first.');
  });
});
