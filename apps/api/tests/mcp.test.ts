import { expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
Object.assign(process.env, { PGLITE_DIR: mkdtempSync(join(tmpdir(), 'tw-')), JWT_SECRET: 'x'.repeat(32), DEMO_PASSWORD: 'demo-pass', DATABASE_URL: '' });

it('runs all eight tools; rejects expired confirmations and closed restaurants', async () => {
  const { seedAll } = await import('../src/seed.js'); await seedAll();
  const { db } = await import('../src/db.js');
  const { createUser } = await import('../src/auth.js');
  const { buildMcpServer } = await import('../src/mcp/server.js');
  const u = (await createUser({ email: 'm@t.test', password: 'password1', name: 'T', city: 'Gurugram', diet: 'nonveg', allergens: [] }))!.user.id;
  await db.query("INSERT INTO addresses (user_id, line, city, is_default) SELECT id, '12 Test Road, Sector 14', city, TRUE FROM users WHERE email LIKE '%@t.test' AND id NOT IN (SELECT user_id FROM addresses)");
  const [st, ct] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 't', version: '1' });
  await buildMcpServer(u).connect(st); await client.connect(ct);
  expect((await client.listTools()).tools.map((t) => t.name).sort()).toEqual(['add_to_cart', 'cancel_order', 'get_menu', 'place_order', 'preview_order', 'search_restaurants', 'track_order', 'view_cart']);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r: any = await client.callTool({ name, arguments: args });
    return r.isError ? JSON.parse(r.content[0].text) : r.structuredContent;
  };
  const item = (await call('search_restaurants')).items[0];
  expect((await call('get_menu', { restaurant_id: item.restaurant_id })).items.length).toBeGreaterThan(0);
  await call('add_to_cart', { item_id: item.id });
  expect((await call('add_to_cart', { item_id: item.id, mode: 'set', qty: 2 })).item_count).toBe(2);
  expect((await call('view_cart')).item_count).toBe(2);
  const old = await call('preview_order');
  await db.query(`UPDATE confirmations SET expires_at = now() - interval '1 minute'`);
  expect((await call('place_order', { confirmation_id: old.confirmation_id })).error).toBe('INVALID_CONFIRMATION');
  const order = await call('place_order', { confirmation_id: (await call('preview_order')).confirmation_id });
  expect((await call('track_order', { order_id: order.order_id })).status).toBe('placed');
  expect((await call('cancel_order', { order_id: order.order_id })).status).toBe('cancelled');
  await db.query('UPDATE restaurants SET is_open = FALSE WHERE id = $1', [item.restaurant_id]);
  expect((await call('add_to_cart', { item_id: item.id })).error).toBe('UNAVAILABLE');
}, 60000);
