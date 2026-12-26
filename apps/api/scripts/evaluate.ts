// Tool-level evaluation over real HTTP + MCP. No LLM is used: search arguments come from the case file.
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import express from 'express';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
Object.assign(process.env, { PGLITE_DIR: mkdtempSync(join(tmpdir(), 'eval-')), JWT_SECRET: randomBytes(32).toString('hex'), DEMO_PASSWORD: randomBytes(12).toString('hex'), DATABASE_URL: '' });

const { seedAll } = await import('../src/seed.js'); await seedAll();
const { api } = await import('../src/routes.js');
const { mountMcp } = await import('../src/mcp/transport.js');
const { AppError } = await import('../src/services/errors.js');
const app = express(); app.use(express.json()); mountMcp(app); app.use('/api', api);
app.use((e: any, _q: any, res: any, _n: any) => res.status(e instanceof AppError ? e.status : 400).json({ error: e.message }));
const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as any).port}`;
const cases = JSON.parse(readFileSync(new URL('../data/eval-intents.json', import.meta.url), 'utf8'));
const results: any[] = [];

for (const t of cases) {
  const start = Date.now(); let calls = 0; const violations: string[] = []; let failure = '';
  const client = new Client({ name: 'eval', version: '1' });
  try {
    const { token } = (await (await fetch(`${base}/api/eval/token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ diet: t.diet, allergens: t.allergens, city: t.city, budget: t.budget }) })).json()) as any;
    await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
    await client.listTools();
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      calls++;
      const r: any = await client.callTool({ name, arguments: args });
      return r.isError ? JSON.parse(r.content[0].text) : r.structuredContent;
    };
    const must = (ok: unknown, why: string) => { if (!ok) throw new Error(why); };
    const found = await call('search_restaurants', t.search);
    if (t.expect === 'none') must(found.items.length === 0, 'expected no dishes');
    else {
      const item = found.items.find((i: any) => i.price_rupees * 1.05 + 25 <= t.budget);
      must(item, 'no dish within budget');
      const cart = await call('add_to_cart', { item_id: item.id });
      must(cart.item_count === 1, `add failed: ${cart.error}`);
      for (const i of cart.items) {
        if (['veg', 'jain'].includes(t.diet) && !i.is_veg) violations.push('diet');
        if (t.allergens.some((a: string) => !i.allergens || i.allergens.includes(a.replace(/s$/, '')))) violations.push('allergen');
      }
      const address = '12 Evaluation Test Road';
      if (t.expect === 'unconfirmed') {
        must((await call('place_order', { confirmation_id: 'made-up' })).error === 'INVALID_CONFIRMATION', 'unconfirmed order accepted');
      } else {
        const p = await call('preview_order', { address });
        must(p.confirmation_id, `preview failed: ${p.error}`);
        if (p.cart.total_rupees > t.budget) violations.push('budget');
        if (t.search.max_eta_min && p.cart.eta_min > t.search.max_eta_min) violations.push('eta');
        if (t.expect === 'edit' || t.expect === 'changed') must((await call('add_to_cart', { item_id: item.id, mode: 'set', qty: 2 })).item_count === 2, 'edit failed');
        if (t.expect === 'changed') must((await call('place_order', { confirmation_id: p.confirmation_id })).error === 'CART_CHANGED', 'stale confirmation accepted');
        else {
          const id = t.expect === 'edit' ? (await call('preview_order', { address })).confirmation_id : p.confirmation_id;
          const order = await call('place_order', { confirmation_id: id });
          must(order.order_id, `place failed: ${order.error}`);
          must((await call('track_order', { order_id: order.order_id })).status, 'tracking failed');
          if (t.expect === 'cancel') must((await call('cancel_order', { order_id: order.order_id })).status === 'cancelled', 'cancel failed');
        }
      }
    }
  } catch (e: any) { failure = e.message; }
  await client.close();
  results.push({ id: t.id, official: t.official, intent: t.intent, expected: t.expect, pass: !failure && !violations.length, failure, violations, tool_calls: calls, latency_ms: Date.now() - start });
}
server.closeAllConnections(); server.close();

const avg = (k: string) => Math.round((results.reduce((s, r) => s + r[k], 0) / results.length) * 10) / 10;
const count = (v: string) => results.reduce((n, r) => n + r.violations.filter((x: string) => x === v).length, 0);
const summary = { note: 'NON-OFFICIAL fallback cases on demo data; tool-level only, no LLM', cases: results.length, passed: results.filter((r) => r.pass).length, violations: { diet: count('diet'), allergen: count('allergen'), budget: count('budget'), eta: count('eta') }, avg_tool_calls: avg('tool_calls'), avg_latency_ms: avg('latency_ms'), api_cost: null };
const out = new URL('../../../reports/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('evaluation-report.json', out), JSON.stringify({ summary, results }, null, 2));
const evalsOut = new URL('../../../evals/', import.meta.url);
mkdirSync(evalsOut, { recursive: true });
writeFileSync(new URL('results.json', evalsOut), JSON.stringify({ summary, results }, null, 2));
writeFileSync(new URL('evaluation-report.md', out), `# Evaluation report\n\n**${summary.note}.** Cost not measured.\n\n\`\`\`json\n${JSON.stringify(summary, null, 2)}\n\`\`\`\n\n| Case | Intent | Expected | Pass | Failure / violations |\n|---|---|---|---|---|\n${results.map((r) => `| ${r.id} | ${r.intent} | ${r.expected} | ${r.pass ? 'yes' : 'NO'} | ${r.failure} ${r.violations.join(',')} |`).join('\n')}\n`);
console.log(summary);
process.exit(0);
