// All configuration comes from environment variables. We validate once at startup so a
// missing secret crashes the server immediately instead of failing later at 2am.
import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') }); // monorepo root (when run from apps/api)
dotenv.config({ path: path.resolve(process.cwd(), '.env') }); // when run from the repo root
dotenv.config(); // apps/api/.env (optional override)

const schema = z.object({
  PORT: z.coerce.number().default(8080),
  DATABASE_URL: z.string().optional().transform((v) => v || undefined),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  DEMO_PASSWORD: z.string().min(6, 'DEMO_PASSWORD must be at least 6 characters'),
  ANTHROPIC_API_KEY: z.string().optional().transform((v) => v || undefined),
  ANTHROPIC_MODEL: z.string().default('claude-sonnet-5-5'),
  GEMINI_API_KEY: z.string().optional().transform((v) => v || undefined),
  GEMINI_MODEL: z.string().default('gemini-3-flash-preview'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  TRAVEL_KMH: z.coerce.number().positive().default(20),
  TAX_PERCENT: z.coerce.number().min(0).default(5),
  SIM_SPEED: z.coerce.number().default(1),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment:\n' + parsed.error.issues.map((i) => ` - ${i.path}: ${i.message}`).join('\n'));
  console.error('Copy .env.example to .env and fill it in.');
  process.exit(1);
}
export const config = parsed.data;
