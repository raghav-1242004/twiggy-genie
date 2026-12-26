import { expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
Object.assign(process.env, { PGLITE_DIR: mkdtempSync(join(tmpdir(), 'tw-')), JWT_SECRET: 'x'.repeat(32), DEMO_PASSWORD: 'demo-pass', DATABASE_URL: '', SIM_SPEED: '100000' });

it('address ownership, distance ETA, Jain accept, full lifecycle push', async () => {
  const { seedAll } = await import('../src/seed.js'); await seedAll();
  const { db } = await import('../src/db.js');
  const { createUser } = await import('../src/auth.js');
  const a = await import('../src/services/address.js'), o = await import('../src/services/orders.js'), c = await import('../src/services/cart.js');
  const make = async (e: string) => (await createUser({ email: e, password: 'password1', name: 'T', city: 'Delhi', diet: 'jain', allergens: [] }))!.user.id;
  const u = await make('j@x.test'), v = await make('k@x.test');
  const [item] = await db.query("SELECT m.id, m.restaurant_id, m.prep_min FROM menu_items m JOIN restaurants r ON r.id = m.restaurant_id WHERE r.is_open AND m.available AND r.city = 'Delhi' LIMIT 1");
  await db.query('UPDATE menu_items SET is_jain = TRUE WHERE id = $1', [item.id]); // test fixture only
  await db.query('UPDATE restaurants SET lat = 28.56, lng = 77.2 WHERE id = $1', [item.restaurant_id]);
  await c.addToCart(u, item.id);
  await expect(o.previewOrder(u)).rejects.toMatchObject({ code: 'ADDRESS_REQUIRED' });
  const addr = await a.saveAddress(u, { line: '12 Test Road, Sector 14', city: 'Delhi', lat: 28.61, lng: 77.2 });
  await c.addToCart(v, item.id).catch(() => {});
  await expect(o.previewOrder(v, { addressId: addr.id })).rejects.toMatchObject({ code: 'ADDRESS_REQUIRED' });
  const p = await o.previewOrder(u);
  expect(p.cart.eta_min).toBe(item.prep_min + a.travelMinutes(28.56, 77.2, 28.61, 77.2)!);
  const order = await o.placeOrder(u, { confirmationId: p.confirmation_id });
  await new Promise((r) => setTimeout(r, 100));
  await o.advanceOrders();
  expect((await o.getOrder(u, order.order_id)).status).toBe('delivered');
  const events = await o.eventsAfter(u, 0);
  expect(await o.eventsAfter(v, 0)).toEqual([]); // isolation
  expect((await o.eventsAfter(u, events[2].id)).length).toBe(events.length - 3); // resume by id
  expect(events.map((e) => e.status)).toEqual(['placed', 'accepted', 'preparing', 'out_for_delivery', 'delivered']);
}, 60000);
