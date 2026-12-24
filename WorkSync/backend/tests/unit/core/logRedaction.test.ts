import { Writable } from 'node:stream';
import cookieParser from 'cookie-parser';
import express from 'express';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { LOG_REDACTION } from '../../../src/config/logger.js';

describe('the request log', () => {
  it('never holds a session: the cookie sent, the cookie set and an Authorization header are hidden, the rest stays', async () => {
    let log = '';
    const stream = new Writable({ write(chunk, _encoding, done) { log += String(chunk); done(); } });
    const app = express();
    app.use(cookieParser(), pinoHttp({ logger: pino({ redact: LOG_REDACTION }, stream) }));
    app.get('/hello', (_req, res) => { res.cookie('ws_session', 'NEW-TOKEN').send('hi'); });
    await request(app).get('/hello').set('Cookie', 'ws_session=OLD-TOKEN').set('Authorization', 'Bearer A-TOKEN');
    expect(log).toContain('/hello');
    expect(log).toContain('"statusCode":200');
    expect(log).not.toMatch(/TOKEN/);
    expect(log.match(/\[hidden\]/g)).toHaveLength(3);
  });
});
