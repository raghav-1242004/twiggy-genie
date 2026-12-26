// Maps any dish name or restaurant to verified high-res local food photos in /dishes/.
export const FALLBACK_FOOD_IMAGE = '/dishes/thali.jpg';

// Full gallery of 22 distinct verified local food photos (all return HTTP 200 instantly).
export const ALL_FOOD_PHOTOS = [
  '/dishes/paneer-curry.jpg',
  '/dishes/biryani.jpg',
  '/dishes/thali.jpg',
  '/dishes/dosa-idli.jpg',
  '/dishes/pizza.jpg',
  '/dishes/momos-noodles.jpg',
  '/dishes/burger-fries.jpg',
  '/dishes/dal-tadka.jpg',
  '/dishes/rajma-chawal.jpg',
  '/dishes/naan.jpg',
  '/dishes/street-food.jpg',
  '/dishes/cat-rolls.jpg',
  '/dishes/cat-chinese.jpg',
  '/dishes/cold-coffee.jpg',
  '/dishes/cat-cakes.jpg',
  '/dishes/cat-desserts.jpg',
  '/dishes/cat-icecream.jpg',
  '/dishes/cat-lassi.jpg',
  '/dishes/cat-samosa.jpg',
  '/dishes/desserts.jpg',
  '/dishes/jeera-rice.jpg',
  '/dishes/chicken-curry.jpg',
];

const CUISINE_POOLS: Record<string, string[]> = {
  home_thali: [
    '/dishes/thali.jpg',
    '/dishes/dal-tadka.jpg',
    '/dishes/rajma-chawal.jpg',
    '/dishes/naan.jpg',
    '/dishes/paneer-curry.jpg',
    '/dishes/jeera-rice.jpg',
    '/dishes/dosa-idli.jpg',
    '/dishes/street-food.jpg',
    '/dishes/cat-samosa.jpg',
    '/dishes/biryani.jpg',
  ],
  cloud_kitchen: [
    '/dishes/biryani.jpg',
    '/dishes/paneer-curry.jpg',
    '/dishes/cat-rolls.jpg',
    '/dishes/cat-chinese.jpg',
    '/dishes/dal-tadka.jpg',
    '/dishes/rajma-chawal.jpg',
    '/dishes/momos-noodles.jpg',
    '/dishes/burger-fries.jpg',
    '/dishes/pizza.jpg',
    '/dishes/naan.jpg',
    '/dishes/thali.jpg',
    '/dishes/chicken-curry.jpg',
  ],
  north_indian: [
    '/dishes/paneer-curry.jpg',
    '/dishes/dal-tadka.jpg',
    '/dishes/naan.jpg',
    '/dishes/rajma-chawal.jpg',
    '/dishes/jeera-rice.jpg',
    '/dishes/thali.jpg',
    '/dishes/chicken-curry.jpg',
    '/dishes/biryani.jpg',
  ],
  biryani: [
    '/dishes/biryani.jpg',
    '/dishes/jeera-rice.jpg',
    '/dishes/chicken-curry.jpg',
    '/dishes/naan.jpg',
    '/dishes/paneer-curry.jpg',
    '/dishes/thali.jpg',
  ],
  street_food: [
    '/dishes/street-food.jpg',
    '/dishes/cat-samosa.jpg',
    '/dishes/cat-rolls.jpg',
    '/dishes/momos-noodles.jpg',
    '/dishes/dosa-idli.jpg',
    '/dishes/burger-fries.jpg',
    '/dishes/cat-lassi.jpg',
  ],
  chinese_momos: [
    '/dishes/cat-chinese.jpg',
    '/dishes/momos-noodles.jpg',
    '/dishes/cat-rolls.jpg',
    '/dishes/street-food.jpg',
    '/dishes/jeera-rice.jpg',
    '/dishes/burger-fries.jpg',
  ],
  south_indian: [
    '/dishes/dosa-idli.jpg',
    '/dishes/thali.jpg',
    '/dishes/jeera-rice.jpg',
    '/dishes/cold-coffee.jpg',
    '/dishes/street-food.jpg',
    '/dishes/cat-samosa.jpg',
  ],
  pizza_fast: [
    '/dishes/pizza.jpg',
    '/dishes/burger-fries.jpg',
    '/dishes/cat-rolls.jpg',
    '/dishes/cold-coffee.jpg',
    '/dishes/cat-chinese.jpg',
    '/dishes/cat-samosa.jpg',
  ],
  cafe_bakery: [
    '/dishes/cold-coffee.jpg',
    '/dishes/cat-cakes.jpg',
    '/dishes/cat-lassi.jpg',
    '/dishes/cat-desserts.jpg',
    '/dishes/cat-icecream.jpg',
    '/dishes/burger-fries.jpg',
    '/dishes/pizza.jpg',
  ],
  sweets_desserts: [
    '/dishes/cat-desserts.jpg',
    '/dishes/desserts.jpg',
    '/dishes/cat-cakes.jpg',
    '/dishes/cat-icecream.jpg',
    '/dishes/cat-lassi.jpg',
    '/dishes/cat-samosa.jpg',
  ],
  mughlai: [
    '/dishes/chicken-curry.jpg',
    '/dishes/biryani.jpg',
    '/dishes/naan.jpg',
    '/dishes/paneer-curry.jpg',
    '/dishes/jeera-rice.jpg',
    '/dishes/cat-rolls.jpg',
  ],
};

/** Deterministic FNV-1a 32-bit string hash (same restaurant always gets the same photo). */
export function hashRestaurantKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function poolForRestaurant(name: string, cuisines: string[] = []): string[] {
  const hay = `${name} ${cuisines.join(' ')}`.toLowerCase();
  if (hay.includes('home-style') || hay.includes('home style') || hay.includes('tiffin') || hay.includes('thali') || hay.includes('dhaba') || hay.includes('meal')) {
    return CUISINE_POOLS.home_thali;
  }
  if (hay.includes('cloud')) return CUISINE_POOLS.cloud_kitchen;
  if (hay.includes('biryani') || hay.includes('hyderabadi') || hay.includes('awadhi')) return CUISINE_POOLS.biryani;
  if (hay.includes('south indian') || hay.includes('dosa') || hay.includes('idli') || hay.includes('udupi')) return CUISINE_POOLS.south_indian;
  if (hay.includes('pizza') || hay.includes('italian') || hay.includes('pasta')) return CUISINE_POOLS.pizza_fast;
  if (hay.includes('chinese') || hay.includes('asian') || hay.includes('momo') || hay.includes('noodle') || hay.includes('tibetan')) return CUISINE_POOLS.chinese_momos;
  if (hay.includes('burger') || hay.includes('fast food') || hay.includes('sandwich') || hay.includes('roll') || hay.includes('wrap')) return CUISINE_POOLS.pizza_fast;
  if (hay.includes('cafe') || hay.includes('coffee') || hay.includes('tea') || hay.includes('chai') || hay.includes('bakery') || hay.includes('cake')) return CUISINE_POOLS.cafe_bakery;
  if (hay.includes('sweet') || hay.includes('mithai') || hay.includes('dessert') || hay.includes('ice cream') || hay.includes('kulfi')) return CUISINE_POOLS.sweets_desserts;
  if (hay.includes('street') || hay.includes('chaat') || hay.includes('samosa') || hay.includes('bati') || hay.includes('snack')) return CUISINE_POOLS.street_food;
  if (hay.includes('mughlai') || hay.includes('kebab') || hay.includes('kabab') || hay.includes('chicken') || hay.includes('tandoor')) return CUISINE_POOLS.mughlai;
  if (hay.includes('north indian') || hay.includes('punjabi') || hay.includes('paneer')) return CUISINE_POOLS.north_indian;
  return ALL_FOOD_PHOTOS;
}

/** Single-item deterministic cover photo from the matching cuisine pool. */
export function getRestaurantCover(name: string, cuisines: string[] = [], id = 0): string {
  const pool = poolForRestaurant(name, cuisines);
  const idx = hashRestaurantKey(`${id}:${name}`) % pool.length;
  return pool[idx];
}

/**
 * Assigns distinct, non-repeating cover photos across a list of restaurant cards.
 * Uses each restaurant's cuisine pool first and avoids matching the previous 10 cards,
 * guaranteeing neighboring cards (and the first 6 visible cards) always show unique photos.
 */
export function assignUniqueCovers<T extends { id: number; name: string; cuisines: string[] }>(
  list: T[],
): Map<number, string> {
  const result = new Map<number, string>();
  const recent: string[] = [];
  const windowSize = 10;

  for (const r of list) {
    const pool = poolForRestaurant(r.name, r.cuisines);
    const start = hashRestaurantKey(`${r.id}:${r.name}`) % pool.length;

    let chosen = '';
    // 1. Prefer an unused image from this restaurant's own cuisine pool
    for (let step = 0; step < pool.length; step++) {
      const candidate = pool[(start + step) % pool.length];
      if (!recent.includes(candidate)) {
        chosen = candidate;
        break;
      }
    }
    // 2. If cuisine pool is exhausted inside the recent window, pick from the full gallery
    if (!chosen) {
      const gStart = hashRestaurantKey(`${r.id}:${r.name}:g`) % ALL_FOOD_PHOTOS.length;
      for (let step = 0; step < ALL_FOOD_PHOTOS.length; step++) {
        const candidate = ALL_FOOD_PHOTOS[(gStart + step) % ALL_FOOD_PHOTOS.length];
        if (!recent.includes(candidate)) {
          chosen = candidate;
          break;
        }
      }
    }
    if (!chosen) chosen = pool[start];

    result.set(r.id, chosen);
    recent.push(chosen);
    if (recent.length > windowSize) recent.shift();
  }
  return result;
}

/** Picks a verified fallback photo different from the failed URL. */
export function getFallbackCover(id: number, failedSrc = ''): string {
  const start = Math.abs(id) % ALL_FOOD_PHOTOS.length;
  for (let i = 0; i < ALL_FOOD_PHOTOS.length; i++) {
    const candidate = ALL_FOOD_PHOTOS[(start + i) % ALL_FOOD_PHOTOS.length];
    if (!failedSrc.endsWith(candidate)) return candidate;
  }
  return FALLBACK_FOOD_IMAGE;
}

export function getDishImage(name: string, isVeg = true): string {
  const n = (name || '').toLowerCase();

  if (n.includes('biryani') || n.includes('pulao') || n.includes('hyderabadi') || n.includes('awadhi')) return '/dishes/biryani.jpg';
  if (n.includes('dosa') || n.includes('idli') || n.includes('uttapam') || n.includes('south indian') || (n.includes('vada') && !n.includes('vada pav'))) return '/dishes/dosa-idli.jpg';
  if (n.includes('momo') || n.includes('noodle') || n.includes('hakka') || n.includes('chowmein') || n.includes('manchurian') || n.includes('fried rice') || n.includes('dimsum') || n.includes('spring roll') || n.includes('chinese') || n.includes('asian') || n.includes('indo-chinese')) return '/dishes/cat-chinese.jpg';
  if (n.includes('pizza') || n.includes('garlic bread') || n.includes('italian') || n.includes('pasta')) return '/dishes/pizza.jpg';
  if (n.includes('roll') || n.includes('wrap') || n.includes('kathi') || n.includes('frankie') || n.includes('shawarma')) return '/dishes/cat-rolls.jpg';
  if (n.includes('burger') || n.includes('fries') || n.includes('sandwich') || n.includes('fast food') || n.includes('continental') || n.includes('american') || n.includes('patties')) return '/dishes/burger-fries.jpg';
  if (n.includes('lassi') || n.includes('shake') || n.includes('juice') || n.includes('mojito') || n.includes('beverage')) return '/dishes/cat-lassi.jpg';
  if (n.includes('coffee') || n.includes('chai') || n.includes('tea') || n.includes('cafe') || n.includes('espresso')) return '/dishes/cold-coffee.jpg';
  if (n.includes('ice cream') || n.includes('gelato') || n.includes('kulfi') || n.includes('sundae')) return '/dishes/cat-icecream.jpg';
  if (n.includes('cake') || n.includes('bakery') || n.includes('pastry') || n.includes('brownie') || n.includes('muffin') || n.includes('cookie')) return '/dishes/cat-cakes.jpg';
  if (n.includes('gulab jamun') || n.includes('mithai') || n.includes('sweet') || n.includes('dessert') || n.includes('lava') || n.includes('kheer') || n.includes('halwa') || n.includes('rasmalai') || n.includes('ladoo') || n.includes('jalebi')) return '/dishes/cat-desserts.jpg';
  if (n.includes('samosa') || n.includes('kachori') || n.includes('pakora')) return '/dishes/cat-samosa.jpg';
  if (n.includes('pav bhaji') || n.includes('chole') || n.includes('bhature') || n.includes('chaat') || n.includes('tikki') || n.includes('vada pav') || n.includes('sev puri') || n.includes('dahi puri') || n.includes('pani puri') || n.includes('misal') || n.includes('baati') || n.includes('bati') || n.includes('poha') || n.includes('street')) return '/dishes/street-food.jpg';
  if (n.includes('thali') || n.includes('tiffin') || n.includes('home style')) return '/dishes/thali.jpg';
  if (n.includes('rajma') || n.includes('dal chawal')) return '/dishes/rajma-chawal.jpg';
  if (n.includes('dal')) return '/dishes/dal-tadka.jpg';
  if (n.includes('jeera rice') || n.includes('steamed rice') || n.includes('plain rice')) return '/dishes/jeera-rice.jpg';
  if (n.includes('naan') || n.includes('roti') || n.includes('paratha') || n.includes('kulcha') || n.includes('chapati')) return '/dishes/naan.jpg';
  if (n.includes('chicken') || n.includes('mutton') || n.includes('rogan') || n.includes('kebab') || n.includes('kabab') || n.includes('fish') || n.includes('prawn') || n.includes('egg') || n.includes('mughlai') || n.includes('tandoor')) return '/dishes/chicken-curry.jpg';
  if (n.includes('paneer') || n.includes('kofta') || n.includes('palak') || n.includes('kadhai') || n.includes('north indian')) return '/dishes/paneer-curry.jpg';

  return isVeg ? '/dishes/thali.jpg' : '/dishes/chicken-curry.jpg';
}
