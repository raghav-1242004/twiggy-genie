import { useEffect, useState } from 'react';
import { api, type Cart, type Order, type Profile } from '../api';
import { getDishImage } from '../dishImages';

const STEPS = ['placed', 'accepted', 'preparing', 'out_for_delivery', 'delivered'];
const STEP_LABEL: Record<string, string> = {
  placed: 'Order placed',
  accepted: 'Restaurant confirmed',
  preparing: 'Being prepared',
  out_for_delivery: 'On the way',
  delivered: 'Delivered',
};

function VegMark({ veg }: { veg: boolean }) {
  return <span className={`vegmark ${veg ? 'veg' : 'nonveg'}`} role="img" aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'} />;
}

const EmptyBagIcon = () => (
  <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true" fill="none">
    <circle cx="32" cy="32" r="29" fill="currentColor" opacity="0.1" />
    <path d="M19 25h26l-2.4 21a3.2 3.2 0 0 1-3.2 2.8H24.6a3.2 3.2 0 0 1-3.2-2.8L19 25Z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M25 25v-2.5a7 7 0 0 1 14 0V25" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M27.5 39.5c1.3 1.4 2.8 2.1 4.5 2.1s3.2-.7 4.5-2.1" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

const rs = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

export default function CartPanel({
  cart,
  onChange,
  profile,
  onGoToCart,
}: {
  cart: Cart | null;
  onChange: (c: Cart) => void;
  profile: Profile | null;
  onGoToCart?: () => void;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [busyItem, setBusyItem] = useState<number | null>(null);
  const [error, setError] = useState('');

  const loadOrders = () => api.orders().then(setOrders).catch(() => {});
  useEffect(() => { loadOrders(); }, []);

  useEffect(() => {
    if (!orders.some((o) => !['delivered', 'cancelled'].includes(o.status))) return;
    const t = setInterval(loadOrders, 6000);
    return () => clearInterval(t);
  }, [orders]);

  async function increment(itemId: number, currentQty: number) {
    if (currentQty >= 10) return;
    setBusyItem(itemId);
    setError('');
    try {
      onChange(await api.addCartItem(itemId, 1));
    } catch (e: any) {
      setError(e.message ?? 'Could not update cart');
    } finally {
      setBusyItem(null);
    }
  }

  async function decrement(itemId: number) {
    setBusyItem(itemId);
    setError('');
    try {
      onChange(await api.removeItem(itemId, 1));
    } catch (e: any) {
      setError(e.message ?? 'Could not update cart');
    } finally {
      setBusyItem(null);
    }
  }

  const items = cart?.items ?? [];

  return (
    <aside className="cartpane" aria-label="Your cart">
      <div className="slip">
        <div className="slip-head">
          <h2>Your cart</h2>
          {items.length > 0 && (
            <span className="slip-count-badge">{cart!.item_count}</span>
          )}
        </div>

        {items.length === 0 ? (
          <div className="slip-empty-state">
            <div className="slip-empty-icon"><EmptyBagIcon /></div>
            <p className="slip-empty">Nothing here yet. Ask Genie for a dish and it will show up on this slip.</p>
          </div>
        ) : (
          <>
            <p className="slip-from">
              From <strong>{cart!.restaurant?.name}</strong>
              {cart!.eta_min != null ? ` · ~${cart!.eta_min} min` : ''}
            </p>
            <ul className="lines">
              {items.map((i) => {
                const busy = busyItem === i.item_id;
                return (
                  <li key={i.item_id} className="slip-line">
                    <div className="slip-thumb-wrap">
                      <img className="slip-thumb" src={getDishImage(i.name, i.is_veg)} alt={i.name} loading="lazy" />
                      <span className={`vegmark slip-veg ${i.is_veg ? 'veg' : 'nonveg'}`} role="img" aria-label={i.is_veg ? 'Vegetarian' : 'Non-vegetarian'} />
                    </div>
                    <div className="l-main">
                      <span className="l-name">{i.name}</span>
                      <div className="l-controls">
                        <div className="slip-stepper" role="group" aria-label={`Quantity for ${i.name}`}>
                          <button type="button" disabled={busy} onClick={() => decrement(i.item_id)} aria-label={`Decrease ${i.name}`}>−</button>
                          <span>{i.qty}</span>
                          <button type="button" disabled={busy || i.qty >= 10} onClick={() => increment(i.item_id, i.qty)} aria-label={`Increase ${i.name}`}>+</button>
                        </div>
                        <small className="l-unit">{rs(i.unit_rupees)} each</small>
                      </div>
                    </div>
                    <span className="l-price">{rs(i.line_rupees)}</span>
                  </li>
                );
              })}
            </ul>

            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{rs(cart!.subtotal_rupees)}</dd></div>
              <div><dt>Delivery</dt><dd>{rs(cart!.delivery_fee_rupees)}</dd></div>
              <div><dt>Taxes</dt><dd>{rs(cart!.tax_rupees)}</dd></div>
              <div className="grand"><dt>To pay</dt><dd>{rs(cart!.total_rupees)}</dd></div>
            </dl>

            {profile && (profile.vegetarian || profile.excludedAllergens.length > 0) && (
              <p className="rules">
                Checked: {[profile.vegetarian && 'vegetarian', ...profile.excludedAllergens.map((a) => `no ${a.replace('_', ' ')}`)].filter(Boolean).join(', ')}
              </p>
            )}
            {error && <p className="error" role="alert">{error}</p>}

            <div className="slip-cta-stack">
              {onGoToCart && (
                <button type="button" className="pf-primary slip-checkout-btn" onClick={onGoToCart}>
                  Go to Cart / Checkout
                </button>
              )}
              <button type="button" className="link slip-clear-link" onClick={() => api.clearCart().then(onChange)}>
                Clear cart
              </button>
            </div>
          </>
        )}
      </div>

      {orders.length > 0 && (
        <div className="orders">
          <h3>Recent Orders</h3>
          {orders.slice(0, 2).map((o) => {
            const at = STEPS.indexOf(o.status);
            return (
              <article key={o.order_id} className="order">
                <header><strong>#{o.order_id}</strong> {o.restaurant}<span>{rs(o.total_rupees)}</span></header>
                <ol className="steps">
                  {STEPS.map((s, idx) => <li key={s} className={idx < at ? 'past' : idx === at ? 'now' : ''}>{STEP_LABEL[s]}</li>)}
                </ol>
                <p className="eta">{o.status === 'cancelled' ? 'Cancelled' : o.status === 'delivered' ? 'Delivered' : `About ${o.minutes_remaining} min left`}</p>
              </article>
            );
          })}
        </div>
      )}
    </aside>
  );
}
