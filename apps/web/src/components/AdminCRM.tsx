import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, type Order, type Profile } from '../api';
import {
  deletePartner,
  PARTNERS_EVENT,
  readActivities,
  readOrderStatusOverrides,
  readPartners,
  setOrderStatusOverride,
  updatePartnerNotes,
  updatePartnerStatus,
  type AdminActivity,
  type PartnerApplication,
  type PartnerStatus,
} from '../partnerStore';

type AdminTab = 'overview' | 'partners' | 'customers' | 'orders';
type PartnerFilter = 'ALL' | PartnerStatus;

const ADMIN_SESSION_KEY = 'twiggy_admin_unlocked_v1';
const ORDER_STATUSES = ['Placed', 'Accepted', 'Preparing', 'Out for Delivery', 'Delivered'];

const DEMO_CUSTOMERS = [
  { name: 'Priya Sharma', email: 'priya@twiggy.test', city: 'Gurugram', diet: 'Vegetarian', allergens: 'peanut, tree_nut', orders: 6, coins: 40 },
  { name: 'Rahul Verma', email: 'rahul@twiggy.test', city: 'Bengaluru', diet: 'Non-Veg', allergens: 'None', orders: 11, coins: 75 },
  { name: 'Meera Iyer', email: 'meera@twiggy.test', city: 'Mumbai', diet: 'Vegetarian', allergens: 'dairy', orders: 4, coins: 25 },
];

const FALLBACK_ORDERS: Order[] = [
  {
    order_id: 4081,
    restaurant: "Haldiram's Express",
    items: [{ name: 'Paneer Butter Masala', qty: 1, unit_rupees: 249 }, { name: 'Garlic Naan', qty: 2, unit_rupees: 55 }],
    total_rupees: 359,
    eta_minutes: 26,
    status: 'Preparing',
    minutes_remaining: 18,
    placed_at: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
    address: 'DLF Phase 2, Gurugram',
  },
  {
    order_id: 4080,
    restaurant: 'Tunday Kababi Heritage',
    items: [{ name: 'Veg Galouti Roll', qty: 2, unit_rupees: 159 }],
    total_rupees: 318,
    eta_minutes: 32,
    status: 'Out for Delivery',
    minutes_remaining: 9,
    placed_at: new Date(Date.now() - 1000 * 60 * 28).toISOString(),
    address: 'Gomti Nagar, Lucknow',
  },
];

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export default function AdminCRM({
  profile,
  walletCoins = 0,
  onBack,
  onViewRestaurants,
}: {
  profile: Profile | null;
  walletCoins?: number;
  onBack: () => void;
  onViewRestaurants: () => void;
}) {
  const [unlocked, setUnlocked] = useState(() => {
    try { return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1'; } catch { return false; }
  });
  const [adminEmail, setAdminEmail] = useState('admin@twiggy.test');
  const [authErr, setAuthErr] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [partners, setPartners] = useState<PartnerApplication[]>(() => readPartners());
  const [activities, setActivities] = useState<AdminActivity[]>(() => readActivities());
  const [orders, setOrders] = useState<Order[]>([]);
  const [overrides, setOverrides] = useState<Record<number, string>>(() => readOrderStatusOverrides());

  const [partnerFilter, setPartnerFilter] = useState<PartnerFilter>('ALL');
  const [partnerQuery, setPartnerQuery] = useState('');
  const [custQuery, setCustQuery] = useState('');
  const [selected, setSelected] = useState<PartnerApplication | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [rejectDraft, setRejectDraft] = useState('');
  const [toast, setToast] = useState('');

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }

  useEffect(() => {
    function sync() {
      setPartners(readPartners());
      setActivities(readActivities());
    }
    window.addEventListener(PARTNERS_EVENT, sync);
    return () => window.removeEventListener(PARTNERS_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    api.orders()
      .then((rows) => setOrders(rows.length ? rows : FALLBACK_ORDERS))
      .catch(() => setOrders(FALLBACK_ORDERS));
  }, [unlocked]);

  useEffect(() => {
    if (selected) {
      setNotesDraft(selected.crmNotes ?? '');
      setRejectDraft(selected.rejectionReason ?? '');
    }
  }, [selected]);

  function handleUnlock(e: FormEvent) {
    e.preventDefault();
    if (!adminEmail.trim().toLowerCase().endsWith('@twiggy.test') && adminEmail.trim().toLowerCase() !== 'admin@twiggy.test') {
      setAuthErr('Enter the demo admin email: admin@twiggy.test');
      return;
    }
    setAuthErr('');
    try { sessionStorage.setItem(ADMIN_SESSION_KEY, '1'); } catch { /* ignore */ }
    setUnlocked(true);
  }

  function handleLock() {
    try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch { /* ignore */ }
    setUnlocked(false);
  }

  function doApprove(p: PartnerApplication) {
    const next = updatePartnerStatus(p.id, 'APPROVED');
    setPartners(next);
    setActivities(readActivities());
    setSelected((cur) => (cur && cur.id === p.id ? next.find((x) => x.id === p.id) ?? null : cur));
    notify(`${p.name} approved & published live to Restaurants and Map!`);
  }

  function doReject(p: PartnerApplication, reason = '') {
    const next = updatePartnerStatus(p.id, 'REJECTED', reason);
    setPartners(next);
    setActivities(readActivities());
    setSelected((cur) => (cur && cur.id === p.id ? next.find((x) => x.id === p.id) ?? null : cur));
    notify(`${p.name} marked as Rejected.`);
  }

  function doDelete(p: PartnerApplication) {
    if (!window.confirm(`Archive and remove "${p.name}" (${p.id})?`)) return;
    const next = deletePartner(p.id);
    setPartners(next);
    setActivities(readActivities());
    if (selected?.id === p.id) setSelected(null);
    notify(`${p.name} removed from CRM.`);
  }

  function saveNotes() {
    if (!selected) return;
    const next = updatePartnerNotes(selected.id, notesDraft);
    setPartners(next);
    setSelected(next.find((x) => x.id === selected.id) ?? null);
    notify('CRM notes saved.');
  }

  function handleOrderStatus(orderId: number, status: string) {
    const next = setOrderStatusOverride(orderId, status);
    setOverrides(next);
    setActivities(readActivities());
    notify(`Order #${orderId} updated to ${status}.`);
  }

  const counts = useMemo(() => ({
    all: partners.length,
    pending: partners.filter((p) => p.status === 'PENDING').length,
    approved: partners.filter((p) => p.status === 'APPROVED').length,
    rejected: partners.filter((p) => p.status === 'REJECTED').length,
  }), [partners]);

  const filteredPartners = useMemo(() => {
    const q = partnerQuery.trim().toLowerCase();
    return partners.filter((p) => {
      if (partnerFilter !== 'ALL' && p.status !== partnerFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    });
  }, [partners, partnerFilter, partnerQuery]);

  const customers = useMemo(() => {
    const base = [...DEMO_CUSTOMERS];
    if (profile) {
      const idx = base.findIndex((c) => c.email.toLowerCase() === profile.email.toLowerCase());
      const row = {
        name: profile.name,
        email: profile.email,
        city: profile.city,
        diet: profile.diet ?? (profile.vegetarian ? 'Vegetarian' : 'Non-Veg'),
        allergens: profile.excludedAllergens.length ? profile.excludedAllergens.join(', ') : 'None',
        orders: Math.max(orders.length, idx >= 0 ? base[idx].orders : 1),
        coins: walletCoins,
      };
      if (idx >= 0) base[idx] = row;
      else base.unshift(row);
    }
    const q = custQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.city.toLowerCase().includes(q));
  }, [profile, orders.length, walletCoins, custQuery]);

  if (!unlocked) {
    return (
      <section className="contentpane adm-gate-wrap">
        <div className="adm-gate-card fp-card">
          <button type="button" className="fp-back" onClick={onBack}>← Back to App</button>
          <span className="fp-kicker">PROTECTED CONSOLE</span>
          <h1>Twiggy Genie Admin CRM</h1>
          <p className="hint">
            Restricted access for approving new kitchens, cloud kitchens &amp; tiffin partners, managing CRM notes, and monitoring live orders.
          </p>
          <form className="adm-gate-form" onSubmit={handleUnlock}>
            <label>
              Admin Email
              <input
                className="fp-input"
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@twiggy.test"
                required
              />
            </label>
            {authErr && <p className="pf-error" role="alert">{authErr}</p>}
            <button type="submit" className="pf-primary">Unlock Demo Admin CRM →</button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="contentpane adm-wrap">
      {toast && (
        <div className="pf-toast success" role="status">
          <span className="pf-toast-icon">✓</span>
          <span>{toast}</span>
          <button type="button" className="pf-toast-close" onClick={() => setToast('')} aria-label="Dismiss">&times;</button>
        </div>
      )}

      <div className="adm-layout">
        {/* Sidebar */}
        <aside className="adm-sidebar">
          <div className="adm-brand">
            <img src="/twiggy-logo.png" alt="Twiggy Genie" width={36} height={36} />
            <div>
              <strong>Admin CRM</strong>
              <small>admin@twiggy.test</small>
            </div>
          </div>

          <nav className="adm-nav" aria-label="Admin CRM navigation">
            <button type="button" className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}>
              <span>📊 Overview</span>
            </button>
            <button type="button" className={tab === 'partners' ? 'on' : ''} onClick={() => setTab('partners')}>
              <span>🏪 Partner CRM</span>
              {counts.pending > 0 && <b className="adm-nav-badge">{counts.pending}</b>}
            </button>
            <button type="button" className={tab === 'customers' ? 'on' : ''} onClick={() => setTab('customers')}>
              <span>👥 Customers</span>
            </button>
            <button type="button" className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}>
              <span>🧾 Orders CRM</span>
            </button>
          </nav>

          <div className="adm-side-foot">
            <button type="button" className="secondary-btn" onClick={onViewRestaurants}>View Live App</button>
            <button type="button" className="link adm-lock-btn" onClick={handleLock}>Lock Admin Session</button>
          </div>
        </aside>

        {/* Main Panel */}
        <div className="adm-main">
          <header className="adm-header">
            <div>
              <span className="fp-kicker">OPERATIONS &amp; PARTNER CRM</span>
              <h1>
                {tab === 'overview' && 'KPI Overview'}
                {tab === 'partners' && 'Partner Onboarding & Approval Queue'}
                {tab === 'customers' && 'Customer Directory'}
                {tab === 'orders' && 'Live Orders Control'}
              </h1>
            </div>
            <button type="button" className="fp-back" onClick={onBack}>← Exit CRM</button>
          </header>

          {/* 1. OVERVIEW */}
          {tab === 'overview' && (
            <div className="adm-stack">
              <div className="adm-kpi-grid">
                <article className="adm-kpi fp-card" onClick={() => { setPartnerFilter('PENDING'); setTab('partners'); }}>
                  <span>Pending Approvals</span>
                  <strong>{counts.pending}</strong>
                  <small>Click to review queue →</small>
                </article>
                <article className="adm-kpi fp-card" onClick={() => { setPartnerFilter('APPROVED'); setTab('partners'); }}>
                  <span>Live Partnered Kitchens</span>
                  <strong>{1111 + counts.approved}</strong>
                  <small>+{counts.approved} approved via CRM</small>
                </article>
                <article className="adm-kpi fp-card" onClick={() => setTab('orders')}>
                  <span>Total Orders Today</span>
                  <strong>{orders.length}</strong>
                  <small>Live status control enabled</small>
                </article>
                <article className="adm-kpi fp-card" onClick={() => { setPartnerFilter('REJECTED'); setTab('partners'); }}>
                  <span>Rejected / On Hold</span>
                  <strong>{counts.rejected}</strong>
                  <small>Archived with CRM reason</small>
                </article>
              </div>

              <div className="fp-card adm-panel">
                <div className="adm-panel-head">
                  <h2>Recent Activity Feed</h2>
                  <button type="button" className="secondary-btn" onClick={() => setTab('partners')}>Open Queue</button>
                </div>
                <ul className="adm-activity-list">
                  {activities.map((a) => (
                    <li key={a.id}>
                      <span className={`adm-act-dot ${a.kind}`} />
                      <span className="adm-act-text">{a.text}</span>
                      <time>{a.time}</time>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* 2. PARTNER CRM & APPROVAL QUEUE */}
          {tab === 'partners' && (
            <div className="adm-stack">
              <div className="adm-toolbar">
                <div className="cr-filter-pills" role="tablist">
                  {([
                    ['ALL', `All (${counts.all})`],
                    ['PENDING', `Pending (${counts.pending})`],
                    ['APPROVED', `Approved Live (${counts.approved})`],
                    ['REJECTED', `Rejected (${counts.rejected})`],
                  ] as [PartnerFilter, string][]).map(([key, label]) => (
                    <button key={key} type="button" className={`cr-pill ${partnerFilter === key ? 'on' : ''}`} onClick={() => setPartnerFilter(key)}>
                      {label}
                    </button>
                  ))}
                </div>
                <input
                  className="fp-input adm-search"
                  placeholder="Search business, owner, city, ID..."
                  value={partnerQuery}
                  onChange={(e) => setPartnerQuery(e.target.value)}
                />
              </div>

              <div className="fp-card adm-table-wrap">
                {filteredPartners.length === 0 ? (
                  <div className="adm-empty">
                    <strong>No {partnerFilter === 'ALL' ? '' : partnerFilter.toLowerCase() + ' '}partner applications right now.</strong>
                    <p className="hint">New kitchens submitted via &ldquo;Partner With Us&rdquo; or the Sign In link appear here automatically.</p>
                  </div>
                ) : (
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Business &amp; Type</th>
                        <th>Owner &amp; Contact</th>
                        <th>City</th>
                        <th>Safety / FSSAI</th>
                        <th>Submitted</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPartners.map((p) => (
                        <tr key={p.id} onClick={() => setSelected(p)} className="adm-row-click">
                          <td>
                            <strong>{p.name}</strong>
                            <small>{p.type} · {p.id}</small>
                          </td>
                          <td>
                            <span>{p.ownerName}</span>
                            <small>{p.phone} · {p.email}</small>
                          </td>
                          <td>{p.city}</td>
                          <td>
                            <span>{p.pureVeg ? 'Pure Veg' : 'Veg & Non-Veg'}</span>
                            <small>FSSAI: {p.fssai || 'Pending'}</small>
                          </td>
                          <td>{fmtDate(p.submittedAt)}</td>
                          <td>
                            <span className={`adm-status ${p.status.toLowerCase()}`}>
                              {p.status}
                            </span>
                          </td>
                          <td onClick={(e) => e.stopPropagation()} className="adm-actions-cell">
                            {p.status !== 'APPROVED' && (
                              <button type="button" className="adm-btn-ok" onClick={() => doApprove(p)}>Approve</button>
                            )}
                            {p.status !== 'REJECTED' && (
                              <button type="button" className="adm-btn-rej" onClick={() => doReject(p)}>Reject</button>
                            )}
                            <button type="button" className="adm-btn-del" onClick={() => doDelete(p)} title="Delete / Archive">🗑</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* 3. CUSTOMERS CRM */}
          {tab === 'customers' && (
            <div className="adm-stack">
              <div className="adm-toolbar">
                <strong>{customers.length} Registered Customers</strong>
                <input
                  className="fp-input adm-search"
                  placeholder="Search name, email, city..."
                  value={custQuery}
                  onChange={(e) => setCustQuery(e.target.value)}
                />
              </div>
              <div className="fp-card adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>City</th>
                      <th>Diet Preference</th>
                      <th>Excluded Allergens</th>
                      <th>Total Orders</th>
                      <th>Coins Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((c) => (
                      <tr key={c.email}>
                        <td>
                          <strong>{c.name}</strong>
                          <small>{c.email}</small>
                        </td>
                        <td>{c.city}</td>
                        <td>{c.diet}</td>
                        <td>{c.allergens}</td>
                        <td>{c.orders}</td>
                        <td><strong>🪙 {c.coins}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. ORDERS CRM */}
          {tab === 'orders' && (
            <div className="adm-stack">
              <div className="fp-card adm-table-wrap">
                {orders.length === 0 ? (
                  <div className="adm-empty">
                    <strong>No orders recorded yet.</strong>
                  </div>
                ) : (
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Restaurant</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Placed</th>
                        <th>Live Status Control</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((o) => {
                        const curStatus = overrides[o.order_id] ?? o.status;
                        return (
                          <tr key={o.order_id}>
                            <td><strong>#{o.order_id}</strong></td>
                            <td>
                              <strong>{o.restaurant}</strong>
                              <small>{o.address || 'Saved customer address'}</small>
                            </td>
                            <td>
                              <span>{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</span>
                            </td>
                            <td><strong>₹{o.total_rupees}</strong></td>
                            <td>{fmtDate(o.placed_at)}</td>
                            <td>
                              <select
                                className="fp-input adm-status-sel"
                                value={curStatus}
                                onChange={(e) => handleOrderStatus(o.order_id, e.target.value)}
                              >
                                {ORDER_STATUSES.map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Partner Detail Drawer / Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            className="sp-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setSelected(null)}
          >
            <motion.div
              className="adm-drawer fp-card"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Partner details"
            >
            <div className="adm-drawer-head">
              <div>
                <span className={`adm-status ${selected.status.toLowerCase()}`}>{selected.status}</span>
                <h2>{selected.name}</h2>
                <p className="hint">{selected.type} · {selected.id} · {selected.city}</p>
              </div>
              <button type="button" className="sp-close" onClick={() => setSelected(null)} aria-label="Close">&times;</button>
            </div>

            <div className="adm-detail-grid">
              <div><small>Owner</small><strong>{selected.ownerName}</strong></div>
              <div><small>Contact</small><strong>{selected.phone} · {selected.email}</strong></div>
              <div><small>Full Address</small><strong>{selected.address}</strong></div>
              <div><small>Coordinates / Radius</small><strong>{selected.lat ?? '—'}, {selected.lng ?? '—'} · {selected.radiusKm} km · {selected.etaMin} min</strong></div>
              <div><small>Cuisines</small><strong>{selected.cuisines.join(', ')}</strong></div>
              <div><small>FSSAI &amp; Safety</small><strong>{selected.fssai} · {selected.pureVeg ? 'Pure Veg' : 'Veg & Non-Veg'}</strong></div>
            </div>

            <div className="adm-sample-box">
              <strong>Sample Menu Item</strong>
              <p>
                <b>{selected.sampleItem.name}</b> — ₹{selected.sampleItem.priceRupees} ({selected.sampleItem.isVeg ? 'Veg' : 'Non-Veg'})
              </p>
              <small>{selected.sampleItem.description}</small>
              <small>Allergens: {selected.allergenInfo}</small>
            </div>

            <label className="adm-notes-field">
              <span>Internal Admin CRM Notes</span>
              <textarea
                className="fp-input"
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Add call notes, verification status, commission terms..."
              />
              <button type="button" className="secondary-btn" onClick={saveNotes}>Save CRM Notes</button>
            </label>

            <label className="adm-notes-field">
              <span>Rejection Reason (optional)</span>
              <input
                className="fp-input"
                value={rejectDraft}
                onChange={(e) => setRejectDraft(e.target.value)}
                placeholder="e.g. Missing valid FSSAI certificate"
              />
            </label>

            <div className="adm-drawer-actions">
              <button type="button" className="pf-primary" onClick={() => doApprove(selected)}>
                ✓ Approve &amp; Go Live
              </button>
              <button type="button" className="adm-btn-rej" onClick={() => doReject(selected, rejectDraft)}>
                Reject
              </button>
              <button type="button" className="adm-btn-del" onClick={() => doDelete(selected)}>
                Delete / Archive
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
