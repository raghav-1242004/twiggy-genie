import { db } from '../db.js';
import { ALLERGENS, normalizeAllergens, type Constraints } from '../safety.js';
import { AppError } from './errors.js';

export interface Profile { name: string; email: string; city: string; vegetarian: boolean; excludedAllergens: string[]; maxSpice: number | null; diet: string | null; budget: number | null }

export async function getProfile(userId: number): Promise<Profile> {
  const [r] = await db.query(
    `SELECT u.name, u.email, u.city, p.is_vegetarian, p.excluded_allergens, p.max_spice, p.diet, p.budget_paise
       FROM users u LEFT JOIN user_prefs p ON p.user_id = u.id WHERE u.id = $1`, [userId]);
  if (!r) throw new AppError('USER_NOT_FOUND', 'User not found', undefined, 404);
  return { name: r.name, email: r.email, city: r.city, vegetarian: !!r.is_vegetarian, excludedAllergens: r.excluded_allergens ?? [], maxSpice: r.max_spice ?? null, diet: r.diet, budget: r.budget_paise == null ? null : r.budget_paise / 100 };
}

export const profileConstraints = (p: Profile): Constraints => ({ vegetarian: p.vegetarian, excludedAllergens: p.excludedAllergens, maxSpice: p.maxSpice, diet: p.diet });

/** Parse allergen names from the caller; reject words we do not understand instead of ignoring them. */
export function parseAllergenInput(names: string[] | undefined): string[] {
  const { allergens, unknown } = normalizeAllergens(names ?? []);
  if (unknown.length) {
    throw new AppError('UNKNOWN_ALLERGEN_NAME', `Unrecognised allergen(s): ${unknown.join(', ')}. Known: ${ALLERGENS.join(', ')}`, { unknown });
  }
  return allergens;
}

export async function updatePrefs(userId: number, p: { vegetarian?: boolean; addAllergens?: string[]; removeAllergens?: string[]; maxSpice?: number | null; diet?: string | null; budget?: number | null }) {
  const cur = await getProfile(userId);
  const add = parseAllergenInput(p.addAllergens);
  const remove = new Set(parseAllergenInput(p.removeAllergens));
  const next = [...new Set([...cur.excludedAllergens, ...add])].filter((a) => !remove.has(a));
  const diet = p.diet === undefined ? cur.diet : p.diet;
  const budget = p.budget === undefined ? cur.budget : p.budget;
  await db.query(
    `INSERT INTO user_prefs (user_id, is_vegetarian, excluded_allergens, max_spice, diet, budget_paise) VALUES ($1,$2,$3::jsonb,$4,$5,$6)
     ON CONFLICT (user_id) DO UPDATE SET is_vegetarian = $2, excluded_allergens = $3::jsonb, max_spice = $4, diet = $5, budget_paise = $6`,
    [userId, p.vegetarian ?? cur.vegetarian, JSON.stringify(next), p.maxSpice === undefined ? cur.maxSpice : p.maxSpice,
      diet, budget == null ? null : Math.round(budget * 100)]);
  return getProfile(userId);
}
