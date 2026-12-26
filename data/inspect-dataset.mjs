#!/usr/bin/env node
// Inspect a candidate normalized dataset without changing it.
import fs from 'node:fs';
const file = process.argv[2] || new URL('./menu.json', import.meta.url);
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!raw || !Array.isArray(raw.restaurants)) {
  console.error('Expected a JSON object with a restaurants array. Inspect and map the actual source schema first.');
  process.exit(2);
}
const restaurants = raw.restaurants;
const dishes = restaurants.reduce((n, r) => n + (Array.isArray(r.items) ? r.items.length : 0), 0);
const count = (field) => restaurants.reduce((n, r) => n + (r.items || []).filter((i) => i[field] !== undefined && i[field] !== null).length, 0);
console.log(JSON.stringify({
  file: String(file),
  restaurants: restaurants.length,
  dishes,
  restaurantsWithCoordinates: restaurants.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng)).length,
  dishesWithJainMetadata: count('jain'),
  dishesWithAllergenMetadata: count('allergens'),
  officialCountGate: restaurants.length === 120 && dishes >= 3000 ? 'PASS' : 'FAIL',
}, null, 2));
