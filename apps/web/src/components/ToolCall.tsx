import { useState } from 'react';

export interface ToolEntry { id: string; name: string; args: Record<string, unknown>; result?: string; isError?: boolean }

// Plain-language titles for the ten tools.
const LABEL: Record<string, string> = {
  get_profile: 'Checked your profile', set_preferences: 'Updated preferences', search_restaurants: 'Searched dishes', get_menu: 'Read the menu', preview_order: 'Previewed the order', cancel_order: 'Cancelled the order', track_order: 'Tracked the order',
  add_to_cart: 'Added to cart', remove_from_cart: 'Removed from cart', view_cart: 'Looked at the cart',
  clear_cart: 'Cleared the cart', place_order: 'Placed the order', get_order_status: 'Checked order status', list_orders: 'Listed orders',
};

function parse(text?: string): any { try { return text ? JSON.parse(text) : undefined; } catch { return undefined; } }

/** One short line saying what came back, so you do not have to open the JSON. */
function summarize(t: ToolEntry): string {
  const r = parse(t.result);
  if (!t.result || !r) return '';
  if (t.isError) return r.message ?? r.error ?? 'Failed';
  switch (t.name) {
    case 'search_restaurants': return `${r.total_matches} safe match${r.total_matches === 1 ? '' : 'es'}${r.hidden_for_safety ? `, ${r.hidden_for_safety} hidden by your diet rules` : ''}`;
    case 'add_to_cart': case 'remove_from_cart': case 'view_cart': case 'clear_cart': return `Cart: ${r.item_count} item${r.item_count === 1 ? '' : 's'}, Rs ${r.total_rupees}`;
    case 'place_order': return `Order #${r.order_id} for Rs ${r.total_rupees}, arriving in about ${r.eta_minutes} min`;
    case 'get_order_status': return `${String(r.status).replace(/_/g, ' ')}, ${r.minutes_remaining} min left`;
    case 'get_profile': return `${r.vegetarian ? 'Vegetarian' : 'No diet rule'}${r.excludedAllergens?.length ? `, avoids ${r.excludedAllergens.join(', ')}` : ''}`;
    default: return 'Done';
  }
}

export default function ToolCall({ tool }: { tool: ToolEntry }) {
  const [open, setOpen] = useState(false);
  const running = tool.result === undefined;
  const blocked = tool.isError && parse(tool.result)?.error === 'BLOCKED_BY_SAFETY';
  const state = running ? 'running' : blocked ? 'blocked' : tool.isError ? 'failed' : 'ok';

  return (
    <div className={`tool ${state}`}>
      <button className="tool-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="tool-dot" aria-hidden />
        <span className="tool-title">{LABEL[tool.name] ?? tool.name}</span>
        <span className="tool-name">{tool.name}</span>
        <span className="tool-sum">{running ? 'running…' : summarize(tool)}</span>
        <span className="tool-flag">{blocked ? 'Blocked for safety' : tool.isError ? 'Error' : ''}</span>
      </button>
      {open && (
        <div className="tool-body">
          <h4>Arguments</h4>
          <pre>{JSON.stringify(tool.args, null, 2)}</pre>
          <h4>Response</h4>
          <pre>{tool.result ?? 'Waiting for the server…'}</pre>
        </div>
      )}
    </div>
  );
}
