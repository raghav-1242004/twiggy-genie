// All network calls live here. The token is kept in localStorage when allowed,
// otherwise in memory, so the app still works in locked-down or incognito windows.
const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export interface CartItem { item_id: number; name: string; qty: number; unit_rupees: number; line_rupees: number; is_veg: boolean; spice_level: number }
export interface Cart {
  restaurant: { id: number; name: string } | null; items: CartItem[];
  subtotal_rupees: number; delivery_fee_rupees: number; tax_rupees: number; total_rupees: number; eta_min: number | null; item_count: number;
}
export interface Order {
  order_id: number; restaurant: string; items: { name: string; qty: number; unit_rupees: number }[];
  total_rupees: number; eta_minutes: number; status: string; minutes_remaining: number; placed_at: string; address?: string;
}
export interface Profile { name: string; email: string; city: string; vegetarian: boolean; excludedAllergens: string[]; maxSpice: number | null; diet: string | null; budget: number | null }
export interface Restaurant {
  id: number; name: string; city: string; cuisines: string[]; rating: number; delivery_min: number; is_open: boolean;
  lat?: number | null; lng?: number | null; address?: string | null; phone?: string | null; reviews?: number | null; category?: string | null;
}
export interface Address { id: number; line: string; city: string; lat: number | null; lng: number | null; is_default: boolean }
export interface MenuItem { id: number; name: string; description: string; restaurant_id: number; restaurant: string; price_rupees: number; is_veg: boolean; spice_level: number; allergens: string[] | null; eta_min: number }

let memToken: string | null = null;
export const getToken = () => { try { return localStorage.getItem('twiggy_token') ?? memToken; } catch { return memToken; } };
export const setToken = (t: string | null) => {
  memToken = t;
  try { t ? localStorage.setItem('twiggy_token', t) : localStorage.removeItem('twiggy_token'); } catch { /* storage blocked: memory only */ }
};

export class ApiError extends Error { constructor(public code: string, message: string, public status: number, public details?: any) { super(message); } }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}), ...init.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login') { setToken(null); location.reload(); }
    throw new ApiError(body.error ?? 'ERROR', body.message ?? 'Request failed', res.status, body.details);
  }
  return body as T;
}

export const api = {
  login: (email: string, password: string) => request<{ token: string; user: { name: string } }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  signup: (body: { name: string; email: string; password: string; diet: 'veg' | 'jain' | 'eggetarian' | 'nonveg'; allergens: string[]; city: string; budget: number }) =>
    request<{ token: string; user: { name: string } }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request<Profile>('/api/me'),
  cart: () => request<Cart>('/api/cart'),
  removeItem: (id: number, qty?: number) => request<Cart>(`/api/cart/items/${id}${qty ? `?qty=${qty}` : ''}`, { method: 'DELETE' }),
  clearCart: () => request<Cart>('/api/cart', { method: 'DELETE' }),
  preview: () => request<{ confirmation_id: string; address: string; cart: Cart }>('/api/orders/preview', { method: 'POST' }),
  addAddress: (line: string, city: string) => request('/api/addresses', { method: 'POST', body: JSON.stringify({ line, city }) }),
  placeOrder: (confirmation_id: string) => request<Order>('/api/orders', { method: 'POST', body: JSON.stringify({ confirmation_id }) }),
  orders: () => request<Order[]>('/api/orders'),
  restaurants: (city?: string) => request<Restaurant[]>(`/api/restaurants${city ? `?city=${encodeURIComponent(city)}` : ''}`),
  menu: (restaurantName: string) => request<{ items: MenuItem[] }>(`/api/search?restaurant_name=${encodeURIComponent(restaurantName)}&limit=20`),
  addresses: () => request<Address[]>('/api/addresses'),
  saveAddress: (address: { id?: number; line: string; city: string; is_default: boolean }) => address.id
    ? request<Address>(`/api/addresses/${address.id}`, { method: 'PUT', body: JSON.stringify(address) })
    : request<Address>('/api/addresses', { method: 'POST', body: JSON.stringify(address) }),
  updatePreferences: (body: { vegetarian?: boolean; add_allergens?: string[]; remove_allergens?: string[]; max_spice?: number | null; diet?: string | null; budget?: number | null }) =>
    request<Profile>('/api/me/preferences', { method: 'PUT', body: JSON.stringify(body) }),
  addCartItem: (itemId: number, qty = 1) => request<Cart>('/api/cart/items', { method: 'POST', body: JSON.stringify({ item_id: itemId, qty }) }),
  cancelOrder: (orderId: number) => request<Order>(`/api/orders/${orderId}/cancel`, { method: 'POST' }),
  ping: () => fetch(BASE + '/health').then((r) => r.ok),
};

/** Read newline-delimited JSON (chat events) or SSE `data:` lines from a fetch stream. */
async function* readLines(res: Response): AsyncGenerator<string> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { yield buf.slice(0, i); buf = buf.slice(i + 1); }
  }
  if (buf) yield buf;
}

export type ChatEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool_call'; id: string; name: string; args: Record<string, unknown> }
  | { type: 'tool_result'; id: string; isError: boolean; result: string }
  | { type: 'done'; history: unknown[]; model?: string }
  | { type: 'error'; message: string };

export async function streamChat(message: string, history: unknown[], onEvent: (e: ChatEvent) => void, signal?: AbortSignal, context?: string) {
  const res = await fetch(BASE + '/api/chat', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify({ message, history, ...(context ? { context } : {}) }),
  });
  if (!res.ok) { const b = await res.json().catch(() => ({})); throw new ApiError(b.error ?? 'ERROR', b.message ?? 'Chat failed', res.status); }
  for await (const line of readLines(res)) if (line.trim()) onEvent(JSON.parse(line));
}

/** Live cart: the server pushes the whole cart on every change. Reconnects by itself if the link drops. */
export function watchCart(onCart: (c: Cart) => void): () => void {
  let stop = false;
  const ctrl = new AbortController();
  (async () => {
    let wait = 1000;
    while (!stop) {
      try {
        const res = await fetch(BASE + '/api/cart/stream', { headers: { Authorization: `Bearer ${getToken()}` }, signal: ctrl.signal });
        if (!res.ok) throw new Error('stream ' + res.status);
        wait = 1000;
        for await (const line of readLines(res)) if (line.startsWith('data: ')) onCart(JSON.parse(line.slice(6)));
      } catch { /* dropped or aborted */ }
      if (!stop) { await new Promise((r) => setTimeout(r, wait)); wait = Math.min(wait * 2, 15000); }
    }
  })();
  return () => { stop = true; ctrl.abort(); };
}

export function watchOrders(on: (e: { order_id: number; status: string }) => void) {
  const ctrl = new AbortController();
  let last = '';
  (async () => {
    while (!ctrl.signal.aborted) {
      try {
        const res = await fetch(BASE + '/api/orders/stream', { headers: { Authorization: `Bearer ${getToken()}`, ...(last ? { 'Last-Event-ID': last } : {}) }, signal: ctrl.signal });
        if (res.ok) for await (const l of readLines(res)) {
          if (l.startsWith('id: ')) last = l.slice(4);
          if (l.startsWith('data: ')) on(JSON.parse(l.slice(6)));
        }
      } catch { /* dropped: retry */ }
      await new Promise((r) => setTimeout(r, 3000));
    }
  })();
  return () => ctrl.abort();
}
