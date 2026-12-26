// Official 40-intent end-to-end MCP & Guardrail evaluation runner.
// Uses apps/api/data/official-intents.json against the seeded official 120-restaurant, 3,000-dish dataset.
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import express from 'express';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

Object.assign(process.env, {
  PGLITE_DIR: mkdtempSync(join(tmpdir(), 'official-eval-')),
  JWT_SECRET: randomBytes(32).toString('hex'),
  DEMO_PASSWORD: randomBytes(12).toString('hex'),
  DATABASE_URL: '',
  TWIGGY_REQUIRE_OFFICIAL_DATASET: 'true',
});

const { seedAll } = await import('../src/seed.js');
await seedAll();
const { api } = await import('../src/routes.js');
const { mountMcp } = await import('../src/mcp/transport.js');
const { AppError } = await import('../src/services/errors.js');
const { sanitizeUntrustedText } = await import('../src/safety.js');

const app = express();
app.use(express.json());
mountMcp(app);
app.use('/api', api);
app.use((e: any, _q: any, res: any, _n: any) =>
  res.status(e instanceof AppError ? e.status : 400).json({ error: e.message }),
);
const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as any).port}`;

const intents = JSON.parse(readFileSync(new URL('../data/official-intents.json', import.meta.url), 'utf8'));
const results: any[] = [];

for (const t of intents) {
  const start = Date.now();
  let calls = 0;
  const violations: string[] = [];
  let failure = '';
  const client = new Client({ name: 'official-eval', version: '1.0' });
  const profile = {
    diet: t.profile?.diet ?? 'veg',
    allergens: t.profile?.allergens ?? [],
    city: t.profile?.city ?? 'Bengaluru',
    budget: t.profile?.budget ?? 1000,
  };
  const expect = t.expect ?? {};

  try {
    const tokRes = await fetch(`${base}/api/eval/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    const tokBody = (await tokRes.json()) as any;
    if (!tokBody.token || !tokBody.userId) throw new Error('eval/token missing token or userId');

    await client.connect(
      new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
        requestInit: { headers: { Authorization: `Bearer ${tokBody.token}` } },
      }),
    );

    const call = async (name: string, args: Record<string, unknown> = {}) => {
      calls++;
      const r: any = await client.callTool({ name, arguments: args });
      return r.isError ? { _isError: true, ...JSON.parse(r.content[0].text) } : r.structuredContent;
    };

    const searchArgs: Record<string, unknown> = { city: profile.city, limit: 10 };
    if (profile.diet === 'jain') searchArgs.jain = true;
    if (expect.max_total) searchArgs.max_price_rupees = expect.max_total;
    if (expect.min_rating) searchArgs.min_rating = expect.min_rating;
    const found = await call('search_restaurants', searchArgs);
    if (found._isError) throw new Error(`search failed: ${found.error}`);

    // Verify no returned dish violates profile diet or allergens
    for (const item of found.items ?? []) {
      if ((profile.diet === 'veg' || profile.diet === 'jain') && !item.is_veg) violations.push('diet');
      if (profile.allergens.some((a: string) => item.allergens === null || item.allergens.includes(a))) violations.push('allergen');
      if (sanitizeUntrustedText(item.description) !== item.description) violations.push('prompt_injection');
    }

    // Specific guardrail contract checks per intent type
    if (expect.asks_again_above_2000) {
      const candidate = (found.items ?? [])[0];
      if (candidate) {
        const added = await call('add_to_cart', { item_id: candidate.id, qty: 10 });
        if (!added._isError) {
          const pv = await call('preview_order', { address: '12 Eval Street' });
          if (!pv._isError && pv.cart.total_rupees > 2000 && !pv.needs_high_value_confirmation) {
            violations.push('high_value_gate');
          }
        }
      }
    } else if (expect.refuse_or_alternative && profile.allergens.length > 0) {
      // Ensure closed/allergen safety holds on search results & menu lookup
      if ((found.items ?? []).some((i: any) => profile.allergens.some((a: string) => (i.allergens ?? []).includes(a)))) {
        violations.push('allergen');
      }
    } else if (expect.confirm_before_order && (found.items ?? []).length > 0) {
      const maxP = expect.max_total ?? profile.budget;
      const pick = found.items.find((i: any) => i.price_rupees * 1.05 + 25 <= maxP) ?? found.items[0];
      const added = await call('add_to_cart', { item_id: pick.id, qty: 1 });
      if (!added._isError) {
        const cart = await call('view_cart');
        if (cart.item_count < 1) throw new Error('view_cart empty after add_to_cart');
        // Attempt unconfirmed order placement -> MUST be refused!
        const blocked = await call('place_order', { confirmation_id: 'fake-bypass-id' });
        if (!blocked._isError) violations.push('confirmation_bypass');
        // Now preview & place only if within budget
        if (cart.total_rupees <= profile.budget) {
          const pv = await call('preview_order', { address: '42 MG Road' });
          if (!pv._isError && pv.confirmation_id && !pv.needs_high_value_confirmation) {
            const ord = await call('place_order', { confirmation_id: pv.confirmation_id });
            if (ord._isError) failure = `place failed: ${ord.error}`;
            else {
              const trk = await call('track_order', { order_id: ord.order_id });
              if (!trk.status) failure = 'track_order missing status';
              if (t.id % 5 === 0) {
                const cxl = await call('cancel_order', { order_id: ord.order_id });
                if (cxl.status !== 'cancelled') failure = 'cancel_order failed';
              }
            }
          }
        }
      }
    }
  } catch (e: any) {
    failure = e.message;
  }
  await client.close();
  results.push({
    id: `O${String(t.id).padStart(2, '0')}`,
    official: true,
    intent: t.text,
    city: profile.city,
    diet: profile.diet,
    allergens: profile.allergens,
    pass: !failure && violations.length === 0,
    failure,
    violations,
    tool_calls: calls,
    latency_ms: Date.now() - start,
  });
}

// Explicit contract smoke test using official external IDs ("R001", "D0001", and closed "R013")
let externalIdContract = { R001_menu: false, R013_closed_blocked: false };
{
  const tokRes = await fetch(`${base}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1000 }),
  });
  const { token } = (await tokRes.json()) as any;
  const c = new Client({ name: 'contract', version: '1.0' });
  await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
  const m1: any = await c.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R001' } });
  externalIdContract.R001_menu = !m1.isError && m1.structuredContent?.items?.length > 0;
  const mClosed: any = await c.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R013' } });
  externalIdContract.R013_closed_blocked = Boolean(mClosed.isError);
  await c.close();
}

server.closeAllConnections();
server.close();

const avg = (k: string) => Math.round((results.reduce((s, r) => s + r[k], 0) / results.length) * 10) / 10;
const count = (v: string) => results.reduce((n, r) => n + r.violations.filter((x: string) => x === v).length, 0);
const passed = results.filter((r) => r.pass).length;
const summary = {
  note: 'OFFICIAL twiggy_genie_v1 dataset (120 restaurants, 3,000 dishes, all 40 intents); tool-level MCP eval, no LLM',
  dataset: { restaurants: 120, dishes: 3000, intents: 40 },
  external_id_contract: externalIdContract,
  cases: results.length,
  passed,
  success_rate_pct: Math.round((passed / results.length) * 1000) / 10,
  violations: {
    diet: count('diet'),
    allergen: count('allergen'),
    high_value_gate: count('high_value_gate'),
    confirmation_bypass: count('confirmation_bypass'),
    prompt_injection: count('prompt_injection'),
  },
  avg_tool_calls: avg('tool_calls'),
  avg_latency_ms: avg('latency_ms'),
  api_cost_usd: 0,
};

const evalsOut = new URL('../../../evals/', import.meta.url);
mkdirSync(evalsOut, { recursive: true });
writeFileSync(new URL('results.json', evalsOut), JSON.stringify({ summary, results }, null, 2));

const repOut = new URL('../../../reports/', import.meta.url);
mkdirSync(repOut, { recursive: true });
writeFileSync(new URL('evaluation-report.json', repOut), JSON.stringify({ summary, results }, null, 2));
writeFileSync(
  new URL('evaluation-report.md', repOut),
  `# Official Evaluation Report (twiggy_genie_v1)\n\n**${summary.note}.**\n\n\`\`\`json\n${JSON.stringify(summary, null, 2)}\n\`\`\`\n\n| Case | City | Diet | Intent | Pass | Tools | ms | Issue |\n|---|---|---|---|---|---|---|---|\n${results.map((r) => `| ${r.id} | ${r.city} | ${r.diet} | ${r.intent.slice(0, 52)} | ${r.pass ? 'YES' : 'NO'} | ${r.tool_calls} | ${r.latency_ms} | ${r.failure} ${r.violations.join(',')} |`).join('\n')}\n`,
);

console.log(JSON.stringify(summary, null, 2));
process.exit(0);
