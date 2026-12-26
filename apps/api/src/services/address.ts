import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db.js';
import { AppError } from './errors.js';

export const AddressSchema = z.object({
  line: z.string().trim().min(8).max(200), city: z.string().trim().min(2),
  lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional(), is_default: z.boolean().optional(),
});
export const listAddresses = (userId: number) => db.query('SELECT id, line, city, lat, lng, is_default FROM addresses WHERE user_id = $1 ORDER BY id', [userId]);

export async function saveAddress(userId: number, a: z.infer<typeof AddressSchema>, id?: number) {
  return db.tx(async (q) => {
    const [{ n }] = await q.query<{ n: number }>('SELECT count(*)::int AS n FROM addresses WHERE user_id = $1', [userId]);
    const def = a.is_default || n === 0;
    if (def) await q.query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1', [userId]);
    const v = [userId, a.line, a.city, a.lat ?? null, a.lng ?? null, def];
    const [row] = id === undefined
      ? await q.query('INSERT INTO addresses (user_id, line, city, lat, lng, is_default) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', v)
      : await q.query('UPDATE addresses SET line=$2, city=$3, lat=$4, lng=$5, is_default = is_default OR $6 WHERE user_id=$1 AND id=$7 RETURNING *', [...v, id]);
    if (!row) throw new AppError('ADDRESS_NOT_FOUND', 'No such address', undefined, 404);
    return row;
  });
}

/** Explicit text, a saved id (must be the caller's), or the default. Never invented. */
export async function resolveAddress(userId: number, p: { addressId?: number; address?: string }) {
  if (p.address?.trim()) return { text: AddressSchema.shape.line.parse(p.address), city: null, lat: null, lng: null };
  const [r] = await db.query('SELECT * FROM addresses WHERE user_id = $1 AND (id = $2 OR ($2::int IS NULL AND is_default))', [userId, p.addressId ?? null]);
  if (!r) throw new AppError('ADDRESS_REQUIRED', 'No delivery address. Ask the user for one');
  return { text: `${r.line}, ${r.city}`, city: r.city as string, lat: r.lat as number | null, lng: r.lng as number | null };
}

/** Haversine distance at an config.TRAVEL_KMH. null when coordinates are missing. */
export function travelMinutes(aLat?: number | null, aLng?: number | null, bLat?: number | null, bLng?: number | null) {
  if (aLat == null || aLng == null || bLat == null || bLng == null) return null;
  const r = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return Math.ceil(((12742 * Math.asin(Math.sqrt(h))) / config.TRAVEL_KMH) * 60);
}

export type Destination = { city: string; lat: number | null; lng: number | null } | undefined;
export const defaultDestination = async (userId: number): Promise<Destination> =>
  (await db.query('SELECT city, lat, lng FROM addresses WHERE user_id = $1 AND is_default', [userId]))[0];

/** Prep + travel. Without usable coordinates, falls back to the listed delivery minutes and says so. */
export function etaFor(r: { prep_min: number; delivery_min: number; city: string; lat: number | null; lng: number | null }, to: Destination) {
  const travel = to && to.city.toLowerCase() === r.city.toLowerCase() ? travelMinutes(r.lat, r.lng, to.lat, to.lng) : null;
  return { eta_min: r.prep_min + (travel ?? r.delivery_min), eta_estimated: travel == null };
}
