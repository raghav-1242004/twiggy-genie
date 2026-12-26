// `npm run seed` loads data/menu.json into the database. It is idempotent (safe to re-run in production):
// rows are upserted by external_id, bad rows are reported and skipped instead of crashing the run.
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { config } from './config.js';
import { db, migrate } from './db.js';
import { hashPassword } from './auth.js';
import { normalizeAllergens } from './safety.js';

// If the real hackathon dataset uses different field names, change ONLY this schema + mapDataset().
const ItemSchema = z.object({
  id: z.string(), name: z.string().min(1), description: z.string().default(''),
  price: z.number().positive(), veg: z.boolean(), spice: z.number().int().min(0).max(3),
  allergens: z.array(z.string()).nullable(), tags: z.array(z.string()).default([]),
  prep: z.number().int().positive(), available: z.boolean().default(true), jain: z.boolean().nullable().optional(),
});
const RestaurantSchema = z.object({
  id: z.string(), name: z.string(), city: z.string(), cuisines: z.array(z.string()),
  rating: z.number(), delivery_min: z.number().int().positive(), open: z.boolean().default(true),
  items: z.array(z.unknown()), lat: z.number().optional(), lng: z.number().optional(),
  address: z.string().nullable().optional(), phone: z.string().nullable().optional(),
  reviews: z.number().int().nonnegative().nullable().optional(), category: z.string().nullable().optional(),
});

export async function seedAll() {
  await migrate();
  const datasetPath = process.env.TWIGGY_DATASET_PATH || new URL('../../../data/menu.json', import.meta.url);
  const raw = JSON.parse(readFileSync(datasetPath, 'utf8'));
  if (!raw || !Array.isArray(raw.restaurants)) throw new Error('Dataset must contain a restaurants array. Inspect/map the official source schema before seeding.');
  let restaurants = 0, items = 0;
  const rejects: string[] = [];

  for (const rr of raw.restaurants) {
    const r = RestaurantSchema.safeParse(rr);
    if (!r.success) { rejects.push(`restaurant ${rr?.id}: ${r.error.issues[0].message}`); continue; }
    const [row] = await db.query<{ id: number }>(
      `INSERT INTO restaurants (external_id, name, city, cuisines, rating, delivery_min, is_open) VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7)
       ON CONFLICT (external_id) DO UPDATE SET name=$2, city=$3, cuisines=$4::jsonb, rating=$5, delivery_min=$6, is_open=$7 RETURNING id`,
      [r.data.id, r.data.name, r.data.city, JSON.stringify(r.data.cuisines), r.data.rating, r.data.delivery_min, r.data.open]);
    await db.query(
      'UPDATE restaurants SET lat = $2, lng = $3, address = $4, phone = $5, reviews = $6, category = $7 WHERE id = $1',
      [row.id, r.data.lat ?? null, r.data.lng ?? null, r.data.address ?? null, r.data.phone ?? null, r.data.reviews ?? null, r.data.category ?? null],
    );
    restaurants++;

    for (const ii of r.data.items) {
      const i = ItemSchema.safeParse(ii);
      if (!i.success) { rejects.push(`item ${(ii as any)?.id}: ${i.error.issues[0].message}`); continue; }
      // Map messy allergen words onto our closed vocabulary. Unknown words => treat data as missing (NULL, fail closed).
      let allergens: string[] | null = null;
      if (i.data.allergens) {
        const n = normalizeAllergens(i.data.allergens);
        allergens = n.unknown.length ? null : n.allergens;
        if (n.unknown.length) rejects.push(`item ${i.data.id}: unknown allergen(s) ${n.unknown.join(',')} -> stored as unknown`);
      }
      await db.query(
        `INSERT INTO menu_items (external_id, restaurant_id, name, description, price_paise, is_veg, spice_level, allergens, tags, prep_min, available)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11)
         ON CONFLICT (external_id) DO UPDATE SET name=$3, description=$4, price_paise=$5, is_veg=$6, spice_level=$7, allergens=$8::jsonb, tags=$9::jsonb, prep_min=$10, available=$11`,
        [i.data.id, row.id, i.data.name, i.data.description, Math.round(i.data.price * 100), i.data.veg, i.data.spice,
         allergens === null ? null : JSON.stringify(allergens), JSON.stringify(i.data.tags), i.data.prep, i.data.available]);
      await db.query('UPDATE menu_items SET is_jain = $2 WHERE external_id = $1', [i.data.id, i.data.jain ?? null]);
      items++;
    }
  }

  // Demo users. Passwords come from DEMO_PASSWORD in the environment, never from the source code.
  const demo = [
    { email: 'priya@twiggy.test', name: 'Priya Sharma', city: 'Gurugram', veg: true, allergens: ['peanut', 'tree_nut'] },
    { email: 'rahul@twiggy.test', name: 'Rahul Verma', city: 'Bengaluru', veg: false, allergens: [] as string[] },
    { email: 'meera@twiggy.test', name: 'Meera Iyer', city: 'Mumbai', veg: false, allergens: ['dairy'] },
  ];
  const hash = await hashPassword(config.DEMO_PASSWORD);
  for (const u of demo) {
    const [row] = await db.query<{ id: number }>(
      `INSERT INTO users (email, password_hash, name, city) VALUES ($1,$2,$3,$4)
       ON CONFLICT (email) DO UPDATE SET password_hash=$2, name=$3, city=$4 RETURNING id`, [u.email, hash, u.name, u.city]);
    await db.query(
      `INSERT INTO user_prefs (user_id, is_vegetarian, excluded_allergens) VALUES ($1,$2,$3::jsonb)
       ON CONFLICT (user_id) DO UPDATE SET is_vegetarian=$2, excluded_allergens=$3::jsonb`, [row.id, u.veg, JSON.stringify(u.allergens)]);
  }

  console.log(`Seeded ${restaurants} restaurants, ${items} items, ${demo.length} demo users.`);
  if (process.env.TWIGGY_REQUIRE_OFFICIAL_DATASET === 'true' && (restaurants !== 120 || items < 3000)) {
    throw new Error(`Official dataset validation failed: got ${restaurants} restaurants and ${items} dishes; expected 120 and at least 3000. No success should be reported.`);
  }
  if (rejects.length) console.log(`Skipped/flagged ${rejects.length}:\n - ` + rejects.join('\n - '));
}

// `npm run seed` runs this file directly; when index.ts imports it, nothing runs automatically.
if (/seed\.(ts|js)$/.test(process.argv[1] ?? '')) {
  seedAll().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
}
