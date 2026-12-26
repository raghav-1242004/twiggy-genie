import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { config } from './config.js';
import { db } from './db.js';

export interface AuthUser { id: number; email: string }
declare module 'express-serve-static-core' { interface Request { user?: AuthUser } }

export const hashPassword = (p: string) => bcrypt.hash(p, 10);

export async function login(email: string, password: string) {
  const [u] = await db.query<{ id: number; email: string; name: string; password_hash: string }>(
    'SELECT id, email, name, password_hash FROM users WHERE email = $1', [email.trim().toLowerCase()]);
  // Same message for "no such user" and "wrong password" so we do not leak which emails exist.
  if (!u || !(await bcrypt.compare(password, u.password_hash))) return null;
  const token = jwt.sign({ sub: u.id, email: u.email }, config.JWT_SECRET, { expiresIn: '7d' });
  return { token, user: { id: u.id, email: u.email, name: u.name } };
}

/** Reads `Authorization: Bearer <jwt>`. Used by both the REST routes and the /mcp endpoint. */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const m = /^Bearer (.+)$/.exec(req.header('authorization') ?? '');
  if (!m) return unauthorized(res);
  try {
    const p = jwt.verify(m[1], config.JWT_SECRET) as unknown as { sub: number; email: string };
    req.user = { id: p.sub, email: p.email };
    next();
  } catch {
    unauthorized(res);
  }
}
function unauthorized(res: Response) {
  res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'UNAUTHORIZED', message: 'Missing or invalid token' });
}

export async function createUser(u: { email: string; password: string; name: string; city: string; diet: string; allergens: string[]; budget?: number }) {
  const [row] = await db.query<{ id: number }>('INSERT INTO users (email, password_hash, name, city) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING RETURNING id',
    [u.email.toLowerCase(), await hashPassword(u.password), u.name, u.city]);
  if (!row) return null;
  await db.query('INSERT INTO user_prefs (user_id, is_vegetarian, excluded_allergens, diet, budget_paise) VALUES ($1,$2,$3::jsonb,$4,$5)',
    [row.id, u.diet === 'veg' || u.diet === 'jain' || u.diet === 'eggetarian', JSON.stringify(u.allergens), u.diet, u.budget ? Math.round(u.budget * 100) : null]);
  return login(u.email, u.password);
}
