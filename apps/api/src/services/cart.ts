import { config } from '../config.js';
import { db, type Queryable } from '../db.js';
import { checkItem, mergeConstraints, type Constraints } from '../safety.js';
import { publishCart } from '../events.js';
import { AppError } from './errors.js';
import { ITEM_SELECT } from './catalogue.js';
import { getProfile, parseAllergenInput, profileConstraints } from './profile.js';

export const DELIVERY_FEE_PAISE = 2500; // flat Rs 25, charged only when the cart has items
const MAX_QTY_PER_ITEM = 10;

/** Extra constraints the caller can pass on top of the saved profile (e.g. "no peanuts" said just now). */
export interface Extra { vegetarian?: boolean; excludedAllergens?: string[] }

export async function constraintsFor(userId: number, extra: Extra = {}): Promise<Constraints> {
  const profile = await getProfile(userId);
  return mergeConstraints(profileConstraints(profile), { vegetarian: extra.vegetarian, excludedAllergens: parseAllergenInput(extra.excludedAllergens) });
}

async function ensureCart(q: Queryable, userId: number): Promise<number> {
  await q.query('INSERT INTO carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [userId]);
  const [c] = await q.query<{ id: number }>('SELECT id FROM carts WHERE user_id = $1', [userId]);
  return c.id;
}

/** The cart as the UI and the AI see it. Prices come from menu_items at read time, in rupees. */
export async function getCart(userId: number, q: Queryable = db) {
  const rows = await q.query(
    `${ITEM_SELECT} JOIN cart_items ci ON ci.menu_item_id = m.id JOIN carts c ON c.id = ci.cart_id
      WHERE c.user_id = $1 ORDER BY m.name`, [userId]);
  return buildView(rows, await qtyMap(q, userId));
}

async function qtyMap(q: Queryable, userId: number) {
  const rows = await q.query<{ menu_item_id: number; qty: number }>(
    'SELECT ci.menu_item_id, ci.qty FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE c.user_id = $1', [userId]);
  return new Map(rows.map((r) => [r.menu_item_id, r.qty]));
}

function buildView(rows: any[], qty: Map<number, number>) {
  const items = rows.map((r) => ({
    item_id: r.id as number,
    name: r.name as string,
    qty: qty.get(r.id) ?? 0,
    unit_rupees: r.price_paise / 100,
    line_rupees: (r.price_paise * (qty.get(r.id) ?? 0)) / 100,
    is_veg: r.is_veg as boolean,
    spice_level: r.spice_level as number,
    allergens: r.allergens as string[] | null,
  }));
  const subtotal = rows.reduce((s, r) => s + r.price_paise * (qty.get(r.id) ?? 0), 0);
  const fee = rows.length ? DELIVERY_FEE_PAISE : 0;
  const tax = Math.round((subtotal * config.TAX_PERCENT) / 100);
  const eta = rows.length ? Math.max(...rows.map((r) => r.prep_min)) + rows[0].delivery_min : null;
  return {
    restaurant: rows.length ? { id: rows[0].restaurant_id as number, name: rows[0].restaurant_name as string } : null,
    items,
    subtotal_rupees: subtotal / 100,
    delivery_fee_rupees: fee / 100,
    tax_rupees: tax / 100,
    total_rupees: (subtotal + fee + tax) / 100,
    eta_min: eta,
    item_count: items.reduce((n, i) => n + i.qty, 0),
  };
}

async function emit(userId: number) { publishCart(userId, await getCart(userId)); }

export async function addToCart(userId: number, itemId: number, qty = 1, extra: Extra = {}) {
  if (!Number.isInteger(qty) || qty < 1) throw new AppError('INVALID_QTY', 'qty must be a whole number of at least 1');
  const constraints = await constraintsFor(userId, extra);

  const [item] = await db.query(`${ITEM_SELECT} WHERE m.id = $1`, [itemId]);
  if (!item) throw new AppError('ITEM_NOT_FOUND', `No menu item with id ${itemId}`, undefined, 404);
  if (!item.available || !item.is_open) throw new AppError('UNAVAILABLE', `${item.name} is not available right now`);

  // THE safety gate. Nothing is written to the cart unless this passes.
  const verdict = checkItem({ isVeg: item.is_veg, allergens: item.allergens, spiceLevel: item.spice_level, isJain: item.is_jain, isEgg: item.tags.includes('egg') }, constraints);
  if (!verdict.ok) {
    throw new AppError('BLOCKED_BY_SAFETY', `${item.name} was NOT added: ${verdict.reasons.join('; ')}`, { item: item.name, reasons: verdict.reasons, applied: constraints });
  }

  await db.tx(async (q) => {
    const cartId = await ensureCart(q, userId);
    const [cur] = await q.query<{ restaurant_id: number | null }>('SELECT restaurant_id FROM carts WHERE id = $1', [cartId]);
    if (cur.restaurant_id && cur.restaurant_id !== item.restaurant_id) {
      const [r] = await q.query<{ name: string }>('SELECT name FROM restaurants WHERE id = $1', [cur.restaurant_id]);
      throw new AppError('CROSS_RESTAURANT', `Your cart already has items from ${r.name}. Clear the cart to order from ${item.restaurant_name}.`, { current_restaurant: r.name });
    }
    const [existing] = await q.query<{ qty: number }>('SELECT qty FROM cart_items WHERE cart_id = $1 AND menu_item_id = $2', [cartId, itemId]);
    const newQty = (existing?.qty ?? 0) + qty;
    if (newQty > MAX_QTY_PER_ITEM) throw new AppError('QTY_LIMIT', `Maximum ${MAX_QTY_PER_ITEM} per item`);
    await q.query(
      `INSERT INTO cart_items (cart_id, menu_item_id, qty) VALUES ($1,$2,$3)
       ON CONFLICT (cart_id, menu_item_id) DO UPDATE SET qty = $3`, [cartId, itemId, newQty]);
    await q.query('UPDATE carts SET restaurant_id = $1 WHERE id = $2', [item.restaurant_id, cartId]);
  });
  await emit(userId);
  return getCart(userId);
}

export async function removeFromCart(userId: number, itemId: number, qty?: number) {
  await db.tx(async (q) => {
    const cartId = await ensureCart(q, userId);
    const [row] = await q.query<{ qty: number }>('SELECT qty FROM cart_items WHERE cart_id = $1 AND menu_item_id = $2', [cartId, itemId]);
    if (!row) throw new AppError('NOT_IN_CART', 'That item is not in the cart', undefined, 404);
    if (qty && qty < row.qty) await q.query('UPDATE cart_items SET qty = qty - $3 WHERE cart_id = $1 AND menu_item_id = $2', [cartId, itemId, qty]);
    else await q.query('DELETE FROM cart_items WHERE cart_id = $1 AND menu_item_id = $2', [cartId, itemId]);
    // An empty cart is not tied to any restaurant any more.
    const [left] = await q.query<{ n: number }>('SELECT count(*)::int AS n FROM cart_items WHERE cart_id = $1', [cartId]);
    if (left.n === 0) await q.query('UPDATE carts SET restaurant_id = NULL WHERE id = $1', [cartId]);
  });
  await emit(userId);
  return getCart(userId);
}

export async function clearCart(userId: number) {
  await db.tx(async (q) => {
    const cartId = await ensureCart(q, userId);
    await q.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
    await q.query('UPDATE carts SET restaurant_id = NULL WHERE id = $1', [cartId]);
  });
  await emit(userId);
  return getCart(userId);
}
