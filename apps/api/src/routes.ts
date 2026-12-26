// REST API used by the web app. Each handler is a few lines: parse input, call a service, return JSON.
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { createUser, login, requireAuth } from './auth.js';
import { AddressSchema, listAddresses, saveAddress } from './services/address.js';
import { subscribeCart } from './events.js';
import { AppError } from './services/errors.js';
import { checkItem } from './safety.js';
import { db } from './db.js';
import { ITEM_SELECT } from './services/catalogue.js';
import { constraintsFor } from './services/cart.js';
import { getProfile, updatePrefs, parseAllergenInput } from './services/profile.js';
import { listCities, listRestaurants, searchItems } from './services/catalogue.js';
import { addToCart, clearCart, getCart, removeFromCart } from './services/cart.js';
import { getOrder, listOrders, eventsAfter, lastEventId, placeOrder, previewOrder, cancelOrder } from './services/orders.js';
import { chatHandler } from './agent.js';

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);
const uid = (req: Request) => req.user!.id;
const idParam = (req: Request, name = 'id') => { const n = Number(req.params[name]); if (!Number.isInteger(n)) throw new AppError('BAD_ID', 'Invalid id'); return n; };

export const api = Router();

const hits = new Map<string, number>();
setInterval(() => hits.clear(), 60_000).unref();
api.use(['/eval/token', '/auth'], (req, _res, next) => {
  const n = (hits.get(req.ip!) ?? 0) + 1;
  hits.set(req.ip!, n);
  next(n > 60 ? new AppError('RATE_LIMITED', 'Too many requests, retry in a minute', undefined, 429) : undefined);
});
api.post('/auth/login', wrap(async (req, res) => {
  const body = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
  if (!body.success) throw new AppError('BAD_REQUEST', 'Email and password are required');
  const out = await login(body.data.email, body.data.password);
  if (!out) throw new AppError('INVALID_CREDENTIALS', 'Wrong email or password', undefined, 401);
  res.json(out);
}));

const profileShape = { diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']), allergens: z.array(z.string()).default([]), city: z.string().min(1), budget: z.number().positive().max(100000) };
api.post('/eval/token', wrap(async (req, res) => {
  const b = z.object(profileShape).parse(req.body);
  const out = await createUser({ ...b, allergens: parseAllergenInput(b.allergens), name: 'Eval user', email: `eval-${randomUUID()}@eval.test`, password: randomUUID() });
  res.json({ token: out!.token, userId: String(out!.user.id) });
}));
api.post('/auth/signup', wrap(async (req, res) => {
  const b = z.object({ ...profileShape, name: z.string().min(1), email: z.string().email(), password: z.string().min(8) }).parse(req.body);
  const out = await createUser({ ...b, allergens: parseAllergenInput(b.allergens) });
  if (!out) throw new AppError('EMAIL_TAKEN', 'Email already registered', undefined, 409);
  res.status(201).json(out);
}));

// Public catalogue
api.get('/cities', wrap(async (_req, res) => res.json(await listCities())));
api.get('/restaurants', wrap(async (req, res) => res.json(await listRestaurants(req.query.city as string | undefined))));

// Everything below needs a logged-in user
api.use(requireAuth);

api.get('/me', wrap(async (req, res) => res.json(await getProfile(uid(req)))));
api.put('/me/preferences', wrap(async (req, res) => {
  const b = z.object({ vegetarian: z.boolean().optional(), add_allergens: z.array(z.string()).optional(), remove_allergens: z.array(z.string()).optional(), max_spice: z.number().int().min(0).max(3).nullable().optional(), diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).nullable().optional(), budget: z.number().positive().max(100000).nullable().optional() }).parse(req.body);
  res.json(await updatePrefs(uid(req), { vegetarian: b.vegetarian, addAllergens: b.add_allergens, removeAllergens: b.remove_allergens, maxSpice: b.max_spice, diet: b.diet, budget: b.budget }));
}));

api.get('/search', wrap(async (req, res) => {
  const q = req.query, num = (v: unknown) => (v === undefined || v === '' ? undefined : Number(v));
  res.json(await searchItems(uid(req), {
    city: q.city as string | undefined, cuisine: q.cuisine as string | undefined, minRating: num(q.min_rating), jain: q.jain === 'true', query: q.q as string | undefined,
    vegetarian: q.vegetarian === 'true' ? true : undefined,
    excludedAllergens: q.exclude ? String(q.exclude).split(',') : undefined,
    restaurantName: q.restaurant_name as string | undefined,
    maxPriceRupees: num(q.max_price), maxEtaMin: num(q.max_eta), minSpice: num(q.min_spice), maxSpice: num(q.max_spice), limit: num(q.limit),
  }));
}));

api.get('/cart', wrap(async (req, res) => res.json(await getCart(uid(req)))));
api.post('/cart/items', wrap(async (req, res) => {
  const b = z.object({ item_id: z.number().int(), qty: z.number().int().min(1).max(10).default(1), vegetarian: z.boolean().optional(), excluded_allergens: z.array(z.string()).optional() }).parse(req.body);
  res.json(await addToCart(uid(req), b.item_id, b.qty, { vegetarian: b.vegetarian, excludedAllergens: b.excluded_allergens }));
}));
api.delete('/cart/items/:itemId', wrap(async (req, res) => res.json(await removeFromCart(uid(req), idParam(req, 'itemId'), req.query.qty ? Number(req.query.qty) : undefined))));
api.delete('/cart', wrap(async (req, res) => res.json(await clearCart(uid(req)))));

// Server-Sent Events: pushes the full cart whenever it changes (from REST *or* MCP).
api.get('/cart/stream', wrap(async (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  const send = (cart: unknown) => res.write(`data: ${JSON.stringify(cart)}\n\n`);
  send(await getCart(uid(req)));
  const off = subscribeCart(uid(req), send);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000); // keeps proxies from closing the idle connection
  req.on('close', () => { off(); clearInterval(ping); });
}));

api.get('/addresses', wrap(async (req, res) => res.json(await listAddresses(uid(req)))));
api.post('/addresses', wrap(async (req, res) => res.status(201).json(await saveAddress(uid(req), AddressSchema.parse(req.body)))));
api.put('/addresses/:id', wrap(async (req, res) => res.json(await saveAddress(uid(req), AddressSchema.parse(req.body), idParam(req)))));
api.get('/orders/stream', wrap(async (req, res) => {
  const resume = Number(req.header('last-event-id'));
  let after = Number.isInteger(resume) && resume >= 0 && req.header('last-event-id') ? resume : await lastEventId(uid(req));
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
  res.write(': ok\n\n');
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      for (const e of await eventsAfter(uid(req), after)) {
        after = e.id;
        res.write(`id: ${e.id}\ndata: ${JSON.stringify(e)}\n\n`);
      }
      res.write(': ping\n\n');
    } catch (e) { console.error(e); } finally { busy = false; }
  }, 2000);
  req.on('close', () => clearInterval(timer));
}));

api.post('/orders', wrap(async (req, res) => {
  const b = z.object({ confirmation_id: z.string(), address: z.string().optional(), max_total_rupees: z.number().positive().optional() }).parse(req.body ?? {});
  res.status(201).json(await placeOrder(uid(req), { confirmationId: b.confirmation_id, address: b.address, maxTotalRupees: b.max_total_rupees }));
}));
api.get('/orders', wrap(async (req, res) => res.json(await listOrders(uid(req)))));
api.get('/orders/:id', wrap(async (req, res) => res.json(await getOrder(uid(req), idParam(req)))));

api.post('/orders/preview', wrap(async (req, res) => res.json(await previewOrder(uid(req), z.object({ address_id: z.number().int().optional(), address: z.string().optional() }).transform((b) => ({ addressId: b.address_id, address: b.address })).parse(req.body ?? {})))));
api.post('/orders/:id/cancel', wrap(async (req, res) => res.json(await cancelOrder(uid(req), idParam(req)))));

// Bonus: lightweight shareable Group Orders (/group/:code) with per-item safety & open-restaurant checks.
interface GroupOrderItem { item_id: number; name: string; added_by: string; qty: number; unit_rupees: number; is_veg: boolean; restaurant_id: number; restaurant: string }
interface GroupOrder { code: string; share_path: string; host_id: number; created_at: string; restaurant_id: number | null; items: GroupOrderItem[] }
const groupOrders = new Map<string, GroupOrder>();

api.post('/group-orders', wrap(async (req, res) => {
  const code = `GRP-${randomUUID().slice(0, 6).toUpperCase()}`;
  const group: GroupOrder = { code, share_path: `/group/${code}`, host_id: uid(req), created_at: new Date().toISOString(), restaurant_id: null, items: [] };
  groupOrders.set(code, group);
  res.status(201).json(group);
}));
api.get('/group-orders/:code', wrap(async (req, res) => {
  const g = groupOrders.get(req.params.code.toUpperCase());
  if (!g) throw new AppError('NOT_FOUND', 'Group order not found', undefined, 404);
  const subtotal_rupees = g.items.reduce((s, i) => s + i.unit_rupees * i.qty, 0);
  res.json({ ...g, subtotal_rupees });
}));
api.post('/group-orders/:code/items', wrap(async (req, res) => {
  const g = groupOrders.get(req.params.code.toUpperCase());
  if (!g) throw new AppError('NOT_FOUND', 'Group order not found', undefined, 404);
  const b = z.object({ item_id: z.number().int(), qty: z.number().int().min(1).max(10).default(1), added_by: z.string().min(1).optional() }).parse(req.body ?? {});
  const [row] = await db.query(`${ITEM_SELECT} WHERE m.id = $1`, [b.item_id]);
  if (!row) throw new AppError('ITEM_NOT_FOUND', 'Dish not found', undefined, 404);
  if (!row.available || !row.is_open) throw new AppError('RESTAURANT_CLOSED', `${row.restaurant} is currently closed`);
  if (g.restaurant_id != null && g.restaurant_id !== row.restaurant_id) {
    throw new AppError('DIFFERENT_RESTAURANT', 'All items in a group order must come from the same restaurant');
  }
  const c = await constraintsFor(uid(req));
  const check = checkItem({ isVeg: row.is_veg, allergens: row.allergens, spiceLevel: row.spice_level, isJain: row.is_jain, isEgg: (row.tags ?? []).includes('egg') }, c);
  if (!check.ok) throw new AppError('SAFETY_BLOCK', `${row.name} blocked: ${check.reasons.join('; ')}`, { reasons: check.reasons });
  g.restaurant_id = row.restaurant_id;
  g.items.push({
    item_id: row.id,
    name: row.name,
    added_by: b.added_by ?? req.user!.email,
    qty: b.qty,
    unit_rupees: row.price_paise / 100,
    is_veg: row.is_veg,
    restaurant_id: row.restaurant_id,
    restaurant: row.restaurant,
  });
  const subtotal_rupees = g.items.reduce((s, i) => s + i.unit_rupees * i.qty, 0);
  res.status(201).json({ ...g, subtotal_rupees });
}));

api.post('/chat', chatHandler);
