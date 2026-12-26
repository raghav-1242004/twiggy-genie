import { expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
Object.assign(process.env, { PGLITE_DIR: mkdtempSync(join(tmpdir(), 'tw-')), JWT_SECRET: 'x'.repeat(32), DEMO_PASSWORD: 'demo-pass', DATABASE_URL: '' });

it('search ETA by distance, order memory, Jain recheck', async () => {
  const { seedAll } = await import('../src/seed.js'); await seedAll();
  const { db } = await import('../src/db.js');
  const { createUser } = await import('../src/auth.js');
  const { saveAddress } = await import('../src/services/address.js');
  const { searchItems } = await import('../src/services/catalogue.js');
  const c = await import('../src/services/cart.js'), o = await import('../src/services/orders.js');
  const u = (await createUser({ email: 'e@x.test', password: 'password1', name: 'T', city: 'Delhi', diet: 'jain', allergens: [] }))!.user.id;
  await db.query('UPDATE menu_items SET is_jain = TRUE'); // test fixture only
  await db.query('UPDATE restaurants SET lat = NULL, lng = NULL'); // simulate missing coordinates first
  const missing = (await searchItems(u, {})).items[0];
  expect(missing.eta_estimated).toBe(true);
  await saveAddress(u, { line: '12 Test Road, Sector 14', city: 'Delhi', lat: 28.61, lng: 77.2 });
  await db.query('UPDATE restaurants SET lat = 29.45, lng = 77.02');
  expect((await searchItems(u, { maxEtaMin: 60 })).total_matches).toBe(0);
  await db.query('UPDATE restaurants SET lat = 28.611, lng = 77.2');
  const near = (await searchItems(u, { maxEtaMin: 60 })).items[0];
  expect(near.eta_estimated).toBe(false);

  await c.addToCart(u, near.id);
  const p = await o.previewOrder(u);
  await db.query('UPDATE menu_items SET is_jain = FALSE');
  await expect(o.placeOrder(u, { confirmationId: p.confirmation_id })).rejects.toMatchObject({ code: 'CART_FAILED_SAFETY_RECHECK' });
  await expect(o.previewOrder(u)).rejects.toMatchObject({ code: 'CART_FAILED_SAFETY_RECHECK' });
  expect(await o.usuals(u)).toEqual([]);
  await db.query('UPDATE menu_items SET is_jain = TRUE');
  await o.placeOrder(u, { confirmationId: (await o.previewOrder(u)).confirmation_id });
  expect(await o.usuals(u)).toMatchObject([{ dish: near.name, times: 1 }]);
}, 60000);
