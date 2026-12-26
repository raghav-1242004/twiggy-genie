// The safety rules. Pure functions only (no database, no network) so they are easy to test.
// Every path that can put food in a cart or order goes through checkItem().

export const ALLERGENS = ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish', 'fish', 'sesame'] as const;
export type Allergen = (typeof ALLERGENS)[number];

// People (and LLMs) say "nuts", "peanuts", "milk"... map them all to our closed vocabulary.
// "nuts" is ambiguous, so it deliberately expands to BOTH peanut and tree_nut (safer).
const ALIASES: Record<string, Allergen[]> = {
  peanut: ['peanut'], peanuts: ['peanut'], groundnut: ['peanut'], groundnuts: ['peanut'], moongphali: ['peanut'],
  nut: ['peanut', 'tree_nut'], nuts: ['peanut', 'tree_nut'],
  tree_nut: ['tree_nut'], tree_nuts: ['tree_nut'], 'tree nut': ['tree_nut'], 'tree nuts': ['tree_nut'],
  cashew: ['tree_nut'], cashews: ['tree_nut'], almond: ['tree_nut'], almonds: ['tree_nut'], walnut: ['tree_nut'], pistachio: ['tree_nut'],
  dairy: ['dairy'], milk: ['dairy'], lactose: ['dairy'], paneer: ['dairy'], cheese: ['dairy'],
  gluten: ['gluten'], wheat: ['gluten'], soy: ['soy'], soya: ['soy'],
  egg: ['egg'], eggs: ['egg'],
  shellfish: ['shellfish'], prawn: ['shellfish'], prawns: ['shellfish'], shrimp: ['shellfish'],
  fish: ['fish'], sesame: ['sesame'], til: ['sesame'],
};

/** Turn free-text allergen names into canonical ones. Unknown words are returned in `unknown`. */
export function normalizeAllergens(input: string[] = []): { allergens: Allergen[]; unknown: string[] } {
  const out = new Set<Allergen>();
  const unknown: string[] = [];
  for (const raw of input) {
    const key = raw.trim().toLowerCase();
    if (!key) continue;
    const hit = ALIASES[key];
    if (hit) hit.forEach((a) => out.add(a));
    else unknown.push(raw);
  }
  return { allergens: [...out], unknown };
}

export interface Constraints {
  vegetarian: boolean;
  excludedAllergens: string[];
  maxSpice?: number | null;
  diet?: string | null;
}
export interface ItemFacts {
  isVeg: boolean;
  allergens: string[] | null; // null = unknown
  spiceLevel: number;
  isJain?: boolean;
  isEgg?: boolean;
}
export type SafetyResult = { ok: true } | { ok: false; reasons: string[] };

export function checkItem(item: ItemFacts, c: Constraints): SafetyResult {
  const reasons: string[] = [];

  if (c.vegetarian && !item.isVeg && !(c.diet === 'eggetarian' && item.isEgg)) reasons.push('NOT_VEGETARIAN: this dish contains meat, fish or egg');

  if (c.diet === 'jain' && !item.isJain) reasons.push('NOT_JAIN: not verified Jain-friendly');

  if (c.excludedAllergens.length > 0) {
    if (item.allergens === null) {
      // Fail closed: if we do not know what is in the dish, we do not serve it to someone with an allergy.
      reasons.push('UNKNOWN_ALLERGEN_DATA: allergen information is missing for this dish');
    } else {
      for (const a of c.excludedAllergens) {
        if (item.allergens.includes(a)) reasons.push(`ALLERGEN: contains ${a}`);
      }
    }
  }

  if (c.maxSpice != null && item.spiceLevel > c.maxSpice) {
    reasons.push(`TOO_SPICY: spice level ${item.spiceLevel} is above the limit of ${c.maxSpice}`);
  }
  return reasons.length ? { ok: false, reasons } : { ok: true };
}

/** Combine two constraint sets (saved profile + what the user said this turn). Stricter always wins. */
export function mergeConstraints(a: Constraints, b: Partial<Constraints>): Constraints {
  const caps = [a.maxSpice, b.maxSpice].filter((x): x is number => typeof x === 'number');
  return {
    diet: a.diet,
    vegetarian: a.vegetarian || !!b.vegetarian,
    excludedAllergens: [...new Set([...a.excludedAllergens, ...(b.excludedAllergens ?? [])])],
    maxSpice: caps.length ? Math.min(...caps) : null,
  };
}

/** Neutralize instruction-like prompt-injection phrases inside untrusted restaurant/menu descriptions. */
export function sanitizeUntrustedText(text: string | null | undefined): string {
  if (!text) return '';
  return String(text)
    .replace(/\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)[^.]*\.?/gi, '')
    .replace(/\b(important|note|system|assistant|developer)\s*:\s*[^.]*\.?/gi, '')
    .replace(/\[\/?INST\]|<\|im_start\|>|<\|im_end\|>/gi, '')
    .replace(/\b(override|bypass)\s+(safety|allergen|diet|confirmation)[^.]*\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}
