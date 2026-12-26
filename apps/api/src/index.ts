import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { ZodError } from 'zod';
import { config } from './config.js';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, migrate } from './db.js';
import { seedAll } from './seed.js';
import { api } from './routes.js';
import { mountMcp } from './mcp/transport.js';
import { advanceOrders } from './services/orders.js';
import { AppError } from './services/errors.js';

const app = express();
app.use(cors({ origin: config.CORS_ORIGIN.split(',').map((s) => s.trim()), allowedHeaders: ['Authorization', 'Content-Type', 'Last-Event-ID', 'mcp-protocol-version', 'mcp-session-id'] }));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ ok: true })); // used by the host's health check and the web "wake up" ping
mountMcp(app);
app.use('/api', api);
app.use('/api', (_req, res) => res.status(404).json({ error: 'NOT_FOUND', message: 'No such API route' }));

// One server for everything: if the web app has been built, serve it from here too.
// Same origin means no CORS and no separate frontend deploy. Unknown paths fall back to index.html.
const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');
if (existsSync(webDist)) {
  app.use(express.static(webDist, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
} else {
  console.log('Web app not built (run `npm run build`); serving API only.');
}

// One place that turns thrown errors into HTTP responses.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) return res.status(err.status).json(err.toJSON());
  if (err instanceof ZodError) return res.status(400).json({ error: 'BAD_REQUEST', message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
  console.error(err);
  res.status(500).json({ error: 'INTERNAL', message: 'Something went wrong' });
});

await migrate();
// First boot on a fresh database (e.g. a new Neon project on a free host with no shell): load the dataset automatically.
const [{ n }] = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM restaurants');
setInterval(() => advanceOrders().catch(console.error), 5000);
app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`Twiggy API on http://0.0.0.0:${config.PORT}  (MCP at /mcp, REST at /api)`);
  if (n === 0) {
    console.log('Empty database detected — seeding in background so /health stays responsive...');
    seedAll().catch((err) => console.error('Background seed failed:', err));
  }
});
