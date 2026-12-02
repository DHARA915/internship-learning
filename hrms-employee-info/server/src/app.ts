import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import employees from './routes/employees.js';
import { masterRouter } from './routes/masters.js';
import { PICKLISTS } from './picklists.js';
import { OPERATORS } from './filters.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => { res.json({ ok: true }); });
  app.get('/api/meta', (_req, res) => { res.json({ picklists: PICKLISTS, operators: OPERATORS }); });
  app.use('/api/employees', employees);
  app.use('/api/departments', masterRouter('departments'));
  app.use('/api/designations', masterRouter('designations'));
  app.use('/api/locations', masterRouter('locations'));
  app.use('/api', (_req, res) => { res.status(404).json({ message: 'Not found' }); });

  // Serve the built React app in production (works from src/ and dist/)
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'client', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (_req, res) => { res.sendFile(path.join(dist, 'index.html')); });
  }

  // malformed JSON etc.
  app.use((err: Error & { type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON body' });
    console.error(err);
    return res.status(500).json({ message: 'Something went wrong. Please try again.' });
  });
  return app;
}
