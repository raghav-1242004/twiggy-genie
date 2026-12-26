import { useEffect, useMemo, useState } from 'react';
import { api, watchOrders, type Order } from '../api';
import Footer from './Footer';
import type { FooterSlug } from './FooterPage';

type FilterTab = 'all' | 'active' | 'delivered' | 'cancelled';
type ToastState = { kind: 'success' | 'error'; message: string; id: number } | null;

const ACTIVE_STATUSES = new Set(['placed', 'accepted', 'preparing', 'out_for_delivery']);
const STEPPER_STAGES = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

const RATINGS_KEY = 'twiggy_order_ratings';

function readRatings(): Record<number, number> {
  try {
    return JSON.parse(localStorage.getItem(RATINGS_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function saveRating(orderId: number, stars: number) {
  const next = { ...readRatings(), [orderId]: stars };
  try { localStorage.setItem(RATINGS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

function isActiveOrder(status: string) {
  return ACTIVE_STATUSES.has(status);
}

function stageIndex(status: string) {
  if (status === 'placed' || status === 'accepted') return 0;
  if (status === 'preparing') return 1;
  if (status === 'out_for_delivery') return 2;
  if (status === 'delivered') return 3;
  return -1;
}

function formatStatus(status: string) {
  if (status === 'out_for_delivery') return 'Out for Delivery';
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function statusTone(status: string) {
  if (status === 'delivered') return 'delivered';
  if (status === 'cancelled') return 'cancelled';
  if (status === 'out_for_delivery') return 'ontheway';
  return 'preparing';
}

function formatTimestamp(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const timePart = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  return `${datePart} • ${timePart}`;
}

function formatRupees(n: number) {
  return `₹${n % 1 === 0 ? n.toFixed(0) : n.toFixed(2)}`;
}

function restaurantInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'TG';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function thumbHue(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 360;
  return hash;
}

function computeBill(order: Order) {
  const subtotal = order.items.reduce((sum, i) => sum + i.unit_rupees * i.qty, 0);
  const deliveryFee = order.items.length ? 25 : 0;
  const estimatedTax = Math.round(subtotal * 5) / 100;
  const rawTotal = subtotal + estimatedTax + deliveryFee;
  const diff = Math.round((rawTotal - order.total_rupees) * 100) / 100;
  const discount = diff > 0.5 ? diff : 0;
  const taxes = discount > 0 ? estimatedTax : Math.max(0, Math.round((order.total_rupees - subtotal - deliveryFee) * 100) / 100);
  return { subtotal, taxes, deliveryFee, discount, total: order.total_rupees };
}

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const BagIcon = () => (
  <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 0 1-8 0" />
  </svg>
);

const UtensilsThumbIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
    <path d="M7 2v20" />
    <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
  </svg>
);

const MapPinIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const CardIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <line x1="2" y1="10" x2="22" y2="10" />
  </svg>
);

const StarIcon = ({ filled }: { filled?: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

function ProgressStepper({ status }: { status: string }) {
  const idx = stageIndex(status);
  const pct = idx <= 0 ? 12 : idx === 1 ? 38 : idx === 2 ? 72 : 100;
  return (
    <div className="ord-stepper" aria-label={`Order progress: ${formatStatus(status)}`}>
      <div className="ord-stepper-track">
        <div className="ord-stepper-fill" style={{ width: `${pct}%` }} />
      </div>
      <ol className="ord-stepper-list">
        {STEPPER_STAGES.map((stage, i) => {
          const state = i < idx ? 'done' : i === idx ? 'current' : 'upcoming';
          return (
            <li key={stage.key} className={`ord-step ${state}`}>
              <span className="ord-step-dot">{state === 'done' ? <CheckIcon /> : null}</span>
              <span className="ord-step-label">{stage.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function Orders({
  onBrowseRestaurants,
  onReordered,
  onTrackOnMap,
  onNavigate,
  onOpenPage,
  onSelectCity,
}: {
  onBrowseRestaurants?: () => void;
  onReordered?: () => void;
  onTrackOnMap?: (orderId: number) => void;
  onNavigate?: (tab: 'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart') => void;
  onOpenPage?: (slug: FooterSlug) => void;
  onSelectCity?: (city: string) => void;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [ratingOrder, setRatingOrder] = useState<Order | null>(null);
  const [hoverStar, setHoverStar] = useState(0);
  const [ratings, setRatings] = useState<Record<number, number>>(readRatings);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const showToast = (message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind, id: Date.now() });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  async function load(silent = false) {
    if (!silent) setLoading(true);
    try {
      const rows = await api.orders();
      setOrders(rows);
      setDetailOrder((cur) => (cur ? rows.find((o) => o.order_id === cur.order_id) ?? cur : null));
      setError('');
    } catch (e: any) {
      setError(e.message ?? 'Could not load orders');
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    load();
    return watchOrders(() => load(true));
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDetailOrder(null);
        setRatingOrder(null);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function cancel(orderId: number) {
    setBusyId(orderId);
    try {
      await api.cancelOrder(orderId);
      await load(true);
      showToast(`Order #${orderId} cancelled.`);
    } catch (e: any) {
      const msg = e.message ?? 'Could not cancel order';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function reorder(order: Order) {
    setBusyId(order.order_id);
    try {
      const menu = await api.menu(order.restaurant);
      let added = 0;
      let skipped = 0;
      for (const item of order.items) {
        const match = menu.items.find((m) => m.name.toLowerCase() === item.name.toLowerCase());
        if (!match) { skipped++; continue; }
        await api.addCartItem(match.id, item.qty);
        added++;
      }
      if (added === 0) {
        showToast('Those items are currently unavailable or blocked by your safety rules.', 'error');
        return;
      }
      showToast(
        skipped > 0
          ? `Added ${added} item(s) to cart (${skipped} unavailable).`
          : `Added ${order.restaurant} items to your cart!`,
      );
      if (onReordered) setTimeout(() => onReordered(), 550);
    } catch (e: any) {
      showToast(e.message ?? 'Could not reorder items', 'error');
    } finally {
      setBusyId(null);
    }
  }

  function submitRating(order: Order, stars: number) {
    const next = saveRating(order.order_id, stars);
    setRatings(next);
    setRatingOrder(null);
    setHoverStar(0);
    showToast(`Thanks for rating ${order.restaurant} ${stars}★!`);
  }

  const counts = useMemo(() => {
    const active = orders.filter((o) => isActiveOrder(o.status)).length;
    const delivered = orders.filter((o) => o.status === 'delivered').length;
    const cancelled = orders.filter((o) => o.status === 'cancelled').length;
    return { all: orders.length, active, delivered, cancelled };
  }, [orders]);

  const activeOrder = useMemo(
    () => orders.find((o) => isActiveOrder(o.status)) ?? null,
    [orders],
  );

  const insights = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled');
    const totalSpent = valid.reduce((sum, o) => sum + o.total_rupees, 0);
    const avg = valid.length ? Math.round(totalSpent / valid.length) : 0;
    const freq: Record<string, number> = {};
    for (const o of valid) freq[o.restaurant] = (freq[o.restaurant] ?? 0) + 1;
    const topSpot = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
    return { totalOrders: orders.length, totalSpent, avg, topSpot };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === 'active' && !isActiveOrder(o.status)) return false;
      if (filter === 'delivered' && o.status !== 'delivered') return false;
      if (filter === 'cancelled' && o.status !== 'cancelled') return false;
      if (q) {
        const hay = `${o.restaurant} #${o.order_id} ${o.items.map((i) => i.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, filter, query]);

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'active', label: 'Active', count: counts.active },
    { key: 'delivered', label: 'Delivered', count: counts.delivered },
    { key: 'cancelled', label: 'Cancelled', count: counts.cancelled },
  ];

  const bill = detailOrder ? computeBill(detailOrder) : null;

  return (
    <section className="contentpane ord-page page-with-footer">
      {toast && (
        <div className={`pf-toast ${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'} aria-live="polite">
          <span className="pf-toast-icon">{toast.kind === 'error' ? '!' : <CheckIcon />}</span>
          <span>{toast.message}</span>
          <button type="button" className="pf-toast-close" onClick={() => setToast(null)} aria-label="Dismiss">&times;</button>
        </div>
      )}

      <div className="ord-shell">
        {/* ---------- 1. Header & Filters ---------- */}
        <header className="ord-header">
          <div>
            <h1>My Orders</h1>
            <p className="hint">
              {orders.length === 0
                ? 'Your order history will appear here.'
                : `${orders.length} ${orders.length === 1 ? 'order' : 'orders'} total${counts.active ? ` · ${counts.active} active now` : ''}`}
            </p>
          </div>
          <div className="ord-search-wrap">
            <SearchIcon />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurant or dish..."
              aria-label="Search orders by restaurant or dish name"
            />
            {query && (
              <button type="button" className="clear-btn" onClick={() => setQuery('')} aria-label="Clear search">&times;</button>
            )}
          </div>
        </header>

        <div className="ord-tabs" role="tablist" aria-label="Filter orders">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={filter === t.key}
              className={`ord-tab ${filter === t.key ? 'on' : ''}`}
              onClick={() => setFilter(t.key)}
            >
              <span>{t.label}</span>
              <span className="ord-tab-count">{t.count}</span>
            </button>
          ))}
        </div>

        {error && <p className="error pf-error" role="alert">{error}</p>}

        {/* ---------- Order Insights Strip ---------- */}
        {!loading && orders.length > 0 && (
          <div className="ord-insights" aria-label="Your ordering insights">
            <div className="ord-insight-card">
              <span>Total Orders</span>
              <strong>{insights.totalOrders}</strong>
            </div>
            <div className="ord-insight-card">
              <span>Total Spent</span>
              <strong>{formatRupees(insights.totalSpent)}</strong>
            </div>
            <div className="ord-insight-card">
              <span>Avg Order</span>
              <strong>{formatRupees(insights.avg)}</strong>
            </div>
            <div className="ord-insight-card">
              <span>Top Spot</span>
              <strong className="ord-top-spot" title={insights.topSpot}>{insights.topSpot}</strong>
            </div>
          </div>
        )}

        {/* ---------- 2. Pinned Live Active Order Banner ---------- */}
        {activeOrder && !loading && (filter === 'all' || filter === 'active') && (
          <article className="ord-live-banner" aria-label="Live active order">
            <div className="ord-live-top">
              <div>
                <div className="ord-live-kicker">
                  <span className="ord-pulse-dot" aria-hidden="true" />
                  <span>Live Order Tracking</span>
                </div>
                <h2>{activeOrder.restaurant}</h2>
                <p className="hint">
                  Order #{activeOrder.order_id} · {formatStatus(activeOrder.status)}
                  {activeOrder.minutes_remaining > 0 ? ` · ~${activeOrder.minutes_remaining} min left` : ' · Arriving shortly'}
                </p>
              </div>
              <div className="ord-live-actions">
                <button type="button" className="pf-primary ord-reorder-btn" onClick={() => onTrackOnMap ? onTrackOnMap(activeOrder.order_id) : setDetailOrder(activeOrder)}>
                  🛵 Track on Map
                </button>
                <button type="button" className="ord-outline-btn" onClick={() => setDetailOrder(activeOrder)}>Details</button>
                {['placed', 'accepted'].includes(activeOrder.status) && (
                  <button type="button" className="ord-cancel-btn" disabled={busyId === activeOrder.order_id} onClick={() => cancel(activeOrder.order_id)}>
                    Cancel
                  </button>
                )}
              </div>
            </div>
            <ProgressStepper status={activeOrder.status} />
          </article>
        )}

        {/* ---------- 3. Orders List / Empty State ---------- */}
        {loading ? (
          <div className="ord-loading">
            <div className="ord-skeleton" />
            <div className="ord-skeleton" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="ord-empty">
            <div className="ord-empty-icon"><BagIcon /></div>
            <h2>{orders.length === 0 ? 'No orders yet' : `No ${filter === 'all' ? 'matching' : filter} orders`}</h2>
            <p className="hint">
              {orders.length === 0
                ? 'Hungry? Explore restaurants near you and place your first order with Twiggy Genie.'
                : 'Try switching filter tabs or clearing your search to see other orders.'}
            </p>
            <div className="ord-empty-actions">
              {(query || filter !== 'all') && orders.length > 0 && (
                <button type="button" className="ord-outline-btn" onClick={() => { setFilter('all'); setQuery(''); }}>
                  Show All Orders
                </button>
              )}
              {onBrowseRestaurants && (
                <button type="button" className="pf-primary" onClick={onBrowseRestaurants}>
                  Browse Restaurants
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="ord-list">
            {filtered.map((order) => {
              const tone = statusTone(order.status);
              const active = isActiveOrder(order.status);
              const hue = thumbHue(order.restaurant);
              const userRating = ratings[order.order_id];
              const itemsSummary = order.items.map((item) => `${item.qty}× ${item.name}`).join(', ');
              return (
                <article className="ord-card" key={order.order_id}>
                  <div
                    className="ord-thumb"
                    style={{ '--thumb-hue': hue } as React.CSSProperties}
                    aria-hidden="true"
                  >
                    <UtensilsThumbIcon />
                    <span>{restaurantInitials(order.restaurant)}</span>
                  </div>

                  <div className="ord-card-content">
                    <div className="ord-card-top">
                      <div className="ord-title-group">
                        <h2>{order.restaurant}</h2>
                        <span className="ord-id">Order #{order.order_id}</span>
                      </div>
                      <span className={`ord-badge ${tone}`}>
                        {active && <span className="ord-badge-dot" aria-hidden="true" />}
                        {formatStatus(order.status)}
                      </span>
                    </div>

                    <div className="ord-card-mid">
                      <p className="ord-items-text">{itemsSummary}</p>
                      <p className="ord-time">{formatTimestamp(order.placed_at)}</p>
                    </div>

                    <div className="ord-card-bottom">
                      <div className="ord-total-wrap">
                        <strong className="ord-total">{formatRupees(order.total_rupees)}</strong>
                        {active && (
                          <span className="ord-eta-note">
                            {order.minutes_remaining > 0 ? `~${order.minutes_remaining} min left` : 'Arriving soon'}
                          </span>
                        )}
                        {userRating ? (
                          <span className="ord-rated-pill">Rated {userRating}★</span>
                        ) : null}
                      </div>

                      <div className="ord-actions">
                        {active ? (
                          <button type="button" className="ord-outline-btn" onClick={() => onTrackOnMap ? onTrackOnMap(order.order_id) : setDetailOrder(order)}>
                            Track Order
                          </button>
                        ) : (
                          <button type="button" className="ord-outline-btn" onClick={() => setDetailOrder(order)}>
                            View Details
                          </button>
                        )}

                        {order.status === 'delivered' && !userRating && (
                          <button type="button" className="ord-outline-btn" onClick={() => { setRatingOrder(order); setHoverStar(0); }}>
                            Rate Order
                          </button>
                        )}

                        {['placed', 'accepted'].includes(order.status) && (
                          <button
                            type="button"
                            className="ord-cancel-btn"
                            disabled={busyId === order.order_id}
                            onClick={() => cancel(order.order_id)}
                          >
                            Cancel
                          </button>
                        )}

                        <button
                          type="button"
                          className="pf-primary ord-reorder-btn"
                          disabled={busyId === order.order_id}
                          onClick={() => reorder(order)}
                        >
                          {busyId === order.order_id ? 'Adding...' : 'Reorder'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* ---------- 4. Slide-Over Details Drawer ---------- */}
      {detailOrder && bill && (
        <div className="ord-overlay" role="presentation" onClick={() => setDetailOrder(null)}>
          <aside
            className="ord-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Order #${detailOrder.order_id} details`}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="ord-drawer-head">
              <div>
                <p className="ord-id">Order #{detailOrder.order_id}</p>
                <h2>{detailOrder.restaurant}</h2>
                <p className="hint">{formatTimestamp(detailOrder.placed_at)}</p>
              </div>
              <button type="button" className="ord-drawer-close" onClick={() => setDetailOrder(null)} aria-label="Close details">&times;</button>
            </header>

            <div className="ord-drawer-body">
              <div className="ord-drawer-status-row">
                <span className={`ord-badge ${statusTone(detailOrder.status)}`}>
                  {isActiveOrder(detailOrder.status) && <span className="ord-badge-dot" aria-hidden="true" />}
                  {formatStatus(detailOrder.status)}
                </span>
                {isActiveOrder(detailOrder.status) && (
                  <span className="hint">
                    {detailOrder.minutes_remaining > 0 ? `ETA ~${detailOrder.minutes_remaining} min` : 'Arriving shortly'}
                  </span>
                )}
              </div>

              {detailOrder.status !== 'cancelled' && (
                <div className="ord-drawer-section">
                  <h3>Order Progress</h3>
                  <ProgressStepper status={detailOrder.status} />
                </div>
              )}

              <div className="ord-drawer-section">
                <h3>Items Ordered</h3>
                <ul className="ord-drawer-items">
                  {detailOrder.items.map((item, idx) => (
                    <li key={idx}>
                      <span><strong>{item.qty}×</strong> {item.name}</span>
                      <span className="ord-amt">{formatRupees(item.unit_rupees * item.qty)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ord-drawer-section">
                <h3>Bill Summary</h3>
                <dl className="ord-bill">
                  <div><dt>Subtotal</dt><dd>{formatRupees(bill.subtotal)}</dd></div>
                  <div><dt>Taxes &amp; GST</dt><dd>{formatRupees(bill.taxes)}</dd></div>
                  <div><dt>Delivery Fee</dt><dd>{formatRupees(bill.deliveryFee)}</dd></div>
                  <div className="ord-bill-discount"><dt>Discount</dt><dd>{bill.discount > 0 ? `-${formatRupees(bill.discount)}` : '₹0'}</dd></div>
                  <div className="ord-bill-total"><dt>Grand Total</dt><dd>{formatRupees(bill.total)}</dd></div>
                </dl>
              </div>

              <div className="ord-drawer-section ord-info-cards">
                <div className="ord-info-box">
                  <div className="ord-info-label"><MapPinIcon /> Delivery Address</div>
                  <p>{detailOrder.address || 'Saved default address'}</p>
                </div>
                <div className="ord-info-box">
                  <div className="ord-info-label"><CardIcon /> Payment Method</div>
                  <p>UPI / Online Pay (Demo)</p>
                </div>
              </div>
            </div>

            <footer className="ord-drawer-foot">
              {['placed', 'accepted'].includes(detailOrder.status) && (
                <button type="button" className="ord-cancel-btn" disabled={busyId === detailOrder.order_id} onClick={() => cancel(detailOrder.order_id)}>
                  Cancel Order
                </button>
              )}
              <button type="button" className="pf-primary" disabled={busyId === detailOrder.order_id} onClick={() => reorder(detailOrder)}>
                {busyId === detailOrder.order_id ? 'Adding...' : 'Reorder Items'}
              </button>
            </footer>
          </aside>
        </div>
      )}

      {/* ---------- Rate Order Modal ---------- */}
      {ratingOrder && (
        <div className="ord-overlay centered" role="presentation" onClick={() => setRatingOrder(null)}>
          <div
            className="ord-rate-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Rate ${ratingOrder.restaurant}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Rate your order</h2>
            <p className="hint">How was your food from <strong>{ratingOrder.restaurant}</strong>?</p>
            <div className="ord-stars" role="group" aria-label="Select rating from 1 to 5 stars">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`ord-star-btn ${star <= hoverStar ? 'active' : ''}`}
                  onMouseEnter={() => setHoverStar(star)}
                  onMouseLeave={() => setHoverStar(0)}
                  onClick={() => submitRating(ratingOrder, star)}
                  aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                >
                  <StarIcon filled={star <= hoverStar} />
                </button>
              ))}
            </div>
            <button type="button" className="link" onClick={() => setRatingOrder(null)}>Maybe later</button>
          </div>
        </div>
      )}
      <Footer onSelectCity={(c) => onSelectCity ? onSelectCity(c) : onBrowseRestaurants?.()} onNavigate={onNavigate} onOpenPage={onOpenPage} />
    </section>
  );
}
