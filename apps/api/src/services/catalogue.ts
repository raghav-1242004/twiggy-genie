import { defaultDestination, etaFor, type Destination } from './address.js';
import { db } from '../db.js';
import { checkItem, mergeConstraints, sanitizeUntrustedText } from '../safety.js';
import { getProfile, parseAllergenInput, profileConstraints } from './profile.js';

export interface SearchParams {
  city?: string;
  query?: string;
  vegetarian?: boolean;
  excludedAllergens?: string[];
  maxPriceRupees?: number;
  maxEtaMin?: number;
  minSpice?: number;
  maxSpice?: number;
  limit?: number;
  cuisine?: string;
  minRating?: number;
  jain?: boolean;
  restaurantName?: string;
}

export const toItemDto = (r: any, to?: Destination) => ({
  id: r.id as number,
  name: sanitizeUntrustedText(r.name),
  description: sanitizeUntrustedText(r.description),
  restaurant_id: r.restaurant_id as number,
  restaurant: r.restaurant_name as string,
  city: r.city as string,
  rating: r.rating as number,
  price_rupees: r.price_paise / 100,
  is_veg: r.is_veg as boolean,
  spice_level: r.spice_level as number, // 0 none, 1 mild, 2 medium, 3 hot
  allergens: r.allergens as string[] | null,
  tags: r.tags as string[],
  ...etaFor(r, to),
});

export const ITEM_SELECT = `
  SELECT m.*, r.name AS restaurant_name, r.city, r.rating, r.delivery_min, r.is_open, r.lat, r.lng, r.cuisines
    FROM menu_items m JOIN restaurants r ON r.id = m.restaurant_id`;

/**
 * Search the menu. The caller's saved profile is ALWAYS applied, on top of whatever
 * was asked this turn, so results never show dishes the user cannot eat.
 */
export async function searchItems(userId: number, p: SearchParams) {
  const profile = await getProfile(userId);
  const constraints = mergeConstraints(profileConstraints(profile), {
    vegetarian: p.vegetarian,
    excludedAllergens: parseAllergenInput(p.excludedAllergens),
    maxSpice: p.maxSpice,
  });
  if (p.jain) Object.assign(constraints, { diet: 'jain', vegetarian: true });
  const city = p.city ?? profile.city;

  const where: string[] = ['r.is_open', 'm.available', 'r.city ILIKE $1'];
  const params: unknown[] = [city];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)); };
  if (p.maxPriceRupees != null) add('m.price_paise <= ?', Math.round(p.maxPriceRupees * 100));
  if (p.minSpice != null) add('m.spice_level >= ?', p.minSpice);
  if (p.cuisine) add('r.cuisines::text ILIKE ?', `%${p.cuisine}%`);
  if (p.minRating != null) add('r.rating >= ?', p.minRating);
  // Every word in the free-text query must match the dish name, description, tags, cuisine or restaurant.
  for (const word of (p.query ?? '').toLowerCase().split(/\s+/).filter(Boolean)) {
    params.push(`%${word}%`);
    const n = `$${params.length}`;
    where.push(`(lower(m.name) LIKE ${n} OR lower(m.description) LIKE ${n} OR m.tags::text ILIKE ${n} OR r.cuisines::text ILIKE ${n} OR lower(r.name) LIKE ${n})`);
  }

  const rows = await db.query(`${ITEM_SELECT} WHERE ${where.join(' AND ')} ORDER BY r.rating DESC, m.price_paise ASC`, params);

  const to = await defaultDestination(userId);
  const safe = [];
  let hidden = 0;
  for (const r of rows) {
    const res = checkItem({ isVeg: r.is_veg, allergens: r.allergens, spiceLevel: r.spice_level, isJain: r.is_jain, isEgg: r.tags.includes('egg') }, constraints);
    if (!res.ok) { hidden++; continue; }
    const dto = toItemDto(r, to);
    if (p.maxEtaMin == null || dto.eta_min <= p.maxEtaMin) safe.push(dto);
  }
  const limit = Math.min(p.limit ?? 8, 20);
  // Discovery is independent of dish text, price and spice: it looks at every open restaurant in the city.
  const menu = await db.query(`${ITEM_SELECT} WHERE r.is_open AND m.available AND r.city ILIKE $1`, [city]);
  const places = new Map<number, { id: number; name: string; rating: number; cuisines: string[]; is_open: boolean; safe_dish_count: number; min_eta_min: number; eta_estimated: boolean }>();
  for (const r of menu) {
    if (p.minRating != null && r.rating < p.minRating) continue;
    if (p.cuisine && !r.cuisines.join(' ').toLowerCase().includes(p.cuisine.toLowerCase())) continue;
    if (p.restaurantName && !r.restaurant_name.toLowerCase().includes(p.restaurantName.toLowerCase())) continue;
    if (!checkItem({ isVeg: r.is_veg, allergens: r.allergens, spiceLevel: r.spice_level, isJain: r.is_jain, isEgg: r.tags.includes('egg') }, constraints).ok) continue;
    const eta = etaFor(r, to);
    if (p.maxEtaMin != null && eta.eta_min > p.maxEtaMin) continue;
    const x = places.get(r.restaurant_id) ?? { id: r.restaurant_id, name: r.restaurant_name, rating: r.rating, cuisines: r.cuisines, is_open: true, safe_dish_count: 0, min_eta_min: eta.eta_min, eta_estimated: eta.eta_estimated };
    x.safe_dish_count++; x.min_eta_min = Math.min(x.min_eta_min, eta.eta_min); places.set(x.id, x);
  }
  return {
    restaurants: [...places.values()].sort((a, b) => b.rating - a.rating).slice(0, 20),
    city,
    applied: { vegetarian: constraints.vegetarian, excluded_allergens: constraints.excludedAllergens, max_price_rupees: p.maxPriceRupees ?? null, max_eta_min: p.maxEtaMin ?? null, min_spice: p.minSpice ?? null },
    hidden_for_safety: hidden,
    total_matches: safe.length,
    items: safe.slice(0, limit),
  };
}

export async function listCities() {
  const rows = await db.query<{ city: string; n: number }>('SELECT city, count(*)::int AS n FROM restaurants GROUP BY city ORDER BY city');
  return rows.map((r) => ({ city: r.city, restaurants: r.n }));
}

export async function listRestaurants(city?: string) {
  const rows = await db.query(
    `SELECT id, name, city, cuisines, rating, delivery_min, is_open, lat, lng, address, phone, reviews, category
       FROM restaurants WHERE ($1::text IS NULL OR city ILIKE $1) ORDER BY rating DESC`, [city ?? null]);
  return rows;
}
