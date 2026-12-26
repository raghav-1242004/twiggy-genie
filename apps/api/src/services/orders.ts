import { createHash, randomUUID } from 'node:crypto';
import { resolveAddress, travelMinutes } from './address.js';
import { db } from '../db.js';
import { config } from '../config.js';
import { checkItem } from '../safety.js';
import { publishCart } from '../events.js';
import { AppError } from './errors.js';
import { DELIVERY_FEE_PAISE, constraintsFor, getCart, type Extra } from './cart.js';
import { ITEM_SELECT } from './catalogue.js';
import { getProfile } from './profile.js';

/**
 * Order status is COMPUTED from the clock, not stored or updated by a background job.
 * That keeps it correct even if a free-tier server was asleep while the "kitchen" was working.
 * SIM_SPEED=30 makes a 30 minute order finish in about a minute (good for demos).
 */
export function simulateStatus(placedAt: Date, etaMinutes: number) {
  const elapsedMin = ((Date.now() - placedAt.getTime()) / 60000) * config.SIM_SPEED;
  const f = elapsedMin / etaMinutes;
  const status = f < 0.08 ? 'placed' : f < 0.25 ? 'accepted' : f < 0.6 ? 'preparing' : f < 1 ? 'out_for_delivery' : 'delivered';
  return { status, minutes_remaining: Math.max(0, Math.ceil(etaMinutes - elapsedMin)) };
}

const FLOW = ['placed', 'accepted', 'preparing', 'out_for_delivery', 'delivered'];
/** Persists progress. Forward only; cancelled orders never move. */
export async function advanceOrders(orderId?: number) {
  const rows = await db.query(`SELECT id, user_id, status, placed_at, eta_minutes FROM orders WHERE cancelled_at IS NULL AND status <> 'delivered' AND ($1::int IS NULL OR id = $1)`, [orderId ?? null]);
  for (const o of rows) {
    const next = simulateStatus(new Date(o.placed_at), o.eta_minutes).status;
    if (FLOW.indexOf(next) > FLOW.indexOf(o.status)) {
      // One stage at a time, so every step is persisted and pushed even after the server slept.
      for (const step of FLOW.slice(FLOW.indexOf(o.status) + 1, FLOW.indexOf(next) + 1)) {
        const hit = await db.query('UPDATE orders SET status = $2 WHERE id = $1 AND status = $3 AND cancelled_at IS NULL RETURNING id', [o.id, step, FLOW[FLOW.indexOf(step) - 1]]);
        if (hit.length) await recordEvent(o.user_id, o.id, step);
      }
    }
  }
}

async function loadOrder(userId: number, orderId: number) {
  await advanceOrders(orderId);
  const [o] = await db.query(
    `SELECT o.*, r.name AS restaurant_name FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.id = $1 AND o.user_id = $2`, [orderId, userId]); // user_id check: nobody can read someone else's order
  if (!o) throw new AppError('ORDER_NOT_FOUND', `No order #${orderId}`, undefined, 404);
  const items = await db.query('SELECT name_snapshot AS name, qty, price_paise FROM order_items WHERE order_id = $1', [orderId]);
  return {
    order_id: o.id as number,
    restaurant: o.restaurant_name as string,
    items: items.map((i: any) => ({ name: i.name, qty: i.qty, unit_rupees: i.price_paise / 100 })),
    total_rupees: o.total_paise / 100,
    eta_minutes: o.eta_minutes as number,
    address: o.address as string,
    placed_at: new Date(o.placed_at).toISOString(),
    ...(o.cancelled_at ? { status: 'cancelled', minutes_remaining: 0 } : { status: o.status as string, minutes_remaining: simulateStatus(new Date(o.placed_at), o.eta_minutes).minutes_remaining }),
  };
}

export const getOrder = loadOrder;

export async function listOrders(userId: number) {
  const ids = await db.query<{ id: number }>('SELECT id FROM orders WHERE user_id = $1 ORDER BY placed_at DESC LIMIT 20', [userId]);
  return Promise.all(ids.map((r) => loadOrder(userId, r.id)));
}

export interface PlaceParams extends Extra { address?: string; maxTotalRupees?: number }

const hashCart = (c: unknown) => createHash('sha256').update(JSON.stringify(c)).digest('hex');

async function validateCart(userId: number, p: PlaceParams) {
  const cart = await getCart(userId);
  if (!cart.items.length || !cart.restaurant) throw new AppError('EMPTY_CART', 'The cart is empty');

  // Re-validate EVERYTHING right before money is taken: the profile may have changed since the item was added.
  const constraints = await constraintsFor(userId, p);
  const rows = await db.query(`${ITEM_SELECT} WHERE m.id = ANY($1::int[])`, [cart.items.map((i) => i.item_id)]);
  const problems: string[] = [];
  for (const r of rows) {
    if (!r.available || !r.is_open) problems.push(`${r.name}: no longer available`);
    const v = checkItem({ isVeg: r.is_veg, allergens: r.allergens, spiceLevel: r.spice_level, isJain: r.is_jain, isEgg: r.tags.includes('egg') }, constraints);
    if (!v.ok) problems.push(`${r.name}: ${v.reasons.join('; ')}`);
  }
  if (problems.length) throw new AppError('CART_FAILED_SAFETY_RECHECK', `Order not placed. ${problems.join(' | ')}`, { problems });

  if (p.maxTotalRupees != null && cart.total_rupees > p.maxTotalRupees) {
    throw new AppError('OVER_BUDGET', `Cart total Rs ${cart.total_rupees} is above your limit of Rs ${p.maxTotalRupees}`, { total: cart.total_rupees });
  }

  const budget = (await getProfile(userId)).budget;
  if (budget != null && cart.total_rupees > budget) throw new AppError('OVER_BUDGET', `Total Rs ${cart.total_rupees} exceeds your saved budget of Rs ${budget}`);
  return cart;
}

export async function previewOrder(userId: number, p: PlaceParams & { addressId?: number } = {}) {
  const cart = await validateCart(userId, p);
  const to = await resolveAddress(userId, p);
  const [r] = await db.query('SELECT city, lat, lng FROM restaurants WHERE id = $1', [cart.restaurant!.id]);
  if (to.city && to.city.toLowerCase() !== r.city.toLowerCase()) throw new AppError('OUT_OF_AREA', `That restaurant does not deliver to ${to.city}`);
  const travel = travelMinutes(r.lat, r.lng, to.lat, to.lng);
  const prep = await db.query<{ p: number }>('SELECT max(prep_min)::int AS p FROM menu_items WHERE id = ANY($1::int[])', [cart.items.map((i) => i.item_id)]);
  const eta = travel == null ? cart.eta_min! : prep[0].p + travel; // fallback: restaurant's listed delivery minutes
  const id = randomUUID();
  const expires = new Date(Date.now() + 5 * 60_000).toISOString();
  await db.query('INSERT INTO confirmations (id, user_id, cart_hash, expires_at, address, eta_min) VALUES ($1,$2,$3,$4,$5,$6)', [id, userId, hashCart(cart), expires, to.text, eta]);
  return { confirmation_id: id, expires_at: expires, needs_high_value_confirmation: cart.total_rupees > 2000, address: to.text, cart: { ...cart, eta_min: eta } };
}

export async function placeOrder(userId: number, p: PlaceParams & { confirmationId?: string; } = {}) {
  if (!p.confirmationId) throw new AppError('CONFIRMATION_REQUIRED', 'Call preview_order first and get the user to approve');
  const cart = await validateCart(userId, p);
  const subtotal = Math.round(cart.subtotal_rupees * 100);

  const orderId = await db.tx(async (q) => {
    const [c] = await q.query<{ cart_hash: string; step: number; address: string; eta_min: number }>(
      'UPDATE confirmations SET used_at = now() WHERE id = $1 AND user_id = $2 AND used_at IS NULL AND expires_at > now() RETURNING cart_hash, step, address, eta_min', [p.confirmationId, userId]);
    if (!c) throw new AppError('INVALID_CONFIRMATION', 'Confirmation is invalid, expired or already used');
    if (c.cart_hash !== hashCart(cart)) throw new AppError('CART_CHANGED', 'Cart changed since the preview. Preview again');
    if (cart.total_rupees > 2000 && c.step < 2) {
      const next = randomUUID();
      await q.query(`INSERT INTO confirmations (id, user_id, cart_hash, expires_at, step, address, eta_min) VALUES ($1,$2,$3, now() + interval '5 minutes', 2, $4, $5)`, [next, userId, c.cart_hash, c.address, c.eta_min]);
      return { next };
    }
    const [o] = await q.query<{ id: number }>(
      `INSERT INTO orders (user_id, restaurant_id, subtotal_paise, delivery_fee_paise, total_paise, eta_minutes, address)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [userId, cart.restaurant!.id, subtotal, DELIVERY_FEE_PAISE, Math.round(cart.total_rupees * 100), c.eta_min, c.address]);
    // Snapshot name and price so later menu edits never rewrite order history.
    for (const i of cart.items) {
      await q.query('INSERT INTO order_items (order_id, menu_item_id, name_snapshot, qty, price_paise) VALUES ($1,$2,$3,$4,$5)',
        [o.id, i.item_id, i.name, i.qty, Math.round(i.unit_rupees * 100)]);
    }
    await q.query('UPDATE orders SET tax_paise = $2 WHERE id = $1', [o.id, Math.round(cart.tax_rupees * 100)]);
    const gone = await q.query('DELETE FROM cart_items WHERE cart_id = (SELECT id FROM carts WHERE user_id = $1) RETURNING menu_item_id', [userId]);
    if (!gone.length) throw new AppError('CART_CHANGED', 'This cart was already ordered');
    await q.query('UPDATE carts SET restaurant_id = NULL WHERE user_id = $1', [userId]);
    return { id: o.id };
  });
  if ('next' in orderId) throw new AppError('HIGH_VALUE_CONFIRMATION', `Total Rs ${cart.total_rupees} is above Rs 2000. Ask the user to approve again, then call place_order with the new confirmation_id`, { confirmation_id: orderId.next, total_rupees: cart.total_rupees }, 409);
  publishCart(userId, await getCart(userId));
  await recordEvent(userId, orderId.id, 'placed');
  return loadOrder(userId, orderId.id);
}

export async function cancelOrder(userId: number, orderId: number) {
  const o = await loadOrder(userId, orderId);
  if (!['placed', 'accepted'].includes(o.status)) throw new AppError('CANNOT_CANCEL', `Order is ${o.status}`, undefined, 409);
  await db.query('UPDATE orders SET cancelled_at = now() WHERE id = $1 AND user_id = $2', [orderId, userId]);
  await recordEvent(userId, orderId, 'cancelled');
  return loadOrder(userId, orderId);
}

/** Real, non-cancelled purchase history, most frequent first. */
export async function usuals(userId: number) {
  return db.query<{ restaurant: string; dish: string; times: number }>(
    `SELECT r.name AS restaurant, i.name_snapshot AS dish, count(DISTINCT o.id)::int AS times
       FROM orders o JOIN order_items i ON i.order_id = o.id JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.user_id = $1 AND o.cancelled_at IS NULL GROUP BY r.name, i.name_snapshot ORDER BY times DESC, dish LIMIT 15`, [userId]);
}

// Events live in the shared database, so any server instance can serve any user's stream.
const recordEvent = (userId: number, orderId: number, status: string) =>
  db.query('INSERT INTO order_events (user_id, order_id, status) VALUES ($1,$2,$3)', [userId, orderId, status]);
export const eventsAfter = (userId: number, after: number) =>
  db.query<{ id: number; order_id: number; status: string }>('SELECT id, order_id, status FROM order_events WHERE user_id = $1 AND id > $2 ORDER BY id LIMIT 100', [userId, after]);
export const lastEventId = async (userId: number) =>
  (await db.query<{ id: number }>('SELECT coalesce(max(id), 0)::int AS id FROM order_events WHERE user_id = $1', [userId]))[0].id;
