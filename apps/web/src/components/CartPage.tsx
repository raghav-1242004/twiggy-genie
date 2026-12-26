import { useEffect, useMemo, useState } from 'react';
import { api, type Address, type Cart, type Profile } from '../api';
import { orderConfirmMessage, speakText } from '../voiceAdvisor';
import { getDishImage } from '../dishImages';
import { findOfferByCode, getTodayOffer } from '../dailyOffers';
import Footer from './Footer';
import type { FooterSlug } from './FooterPage';

type ToastState = { kind: 'success' | 'error'; message: string; id: number } | null;
type PayMethod = 'upi' | 'card' | 'wallet' | 'netbanking' | 'cod';

interface OfferRule {
  code: string;
  label: string;
  detail: string;
  minSubtotal: number;
  prepaidOnly?: boolean;
  freeDelivery?: boolean;
  forMethod?: PayMethod;
  compute: (subtotal: number, deliveryFee: number) => number;
}

const CORE_OFFERS: OfferRule[] = [
  {
    code: 'UPI75',
    label: 'Flat ₹75 OFF via UPI',
    detail: 'Min order ₹299 · Prepaid UPI only',
    minSubtotal: 299,
    prepaidOnly: true,
    forMethod: 'upi',
    compute: () => 75,
  },
  {
    code: 'CARD150',
    label: '15% OFF up to ₹150',
    detail: 'Min order ₹499 · HDFC / ICICI / Cards',
    minSubtotal: 499,
    prepaidOnly: true,
    forMethod: 'card',
    compute: (s) => Math.min(150, Math.round(s * 0.15)),
  },
  {
    code: 'THALIFREE',
    label: 'Free Gulab Jamun',
    detail: 'With any Deluxe / Family Thali (₹80 value preview)',
    minSubtotal: 199,
    compute: () => 0,
  },
  {
    code: 'WELCOME10',
    label: '10% OFF + Free Delivery',
    detail: 'First order welcome offer (up to ₹100)',
    minSubtotal: 100,
    freeDelivery: true,
    compute: (s) => Math.min(100, Math.round(s * 0.1)),
  },
];

const STATIC_EXTRA: Record<string, OfferRule> = {
  GENIE50: {
    code: 'GENIE50',
    label: 'Flat ₹50 OFF',
    detail: 'Min order ₹200',
    minSubtotal: 200,
    compute: () => 50,
  },
};

function resolvePromo(code: string): OfferRule | undefined {
  const norm = code.trim().toUpperCase();
  const core = CORE_OFFERS.find((o) => o.code === norm);
  if (core) return core;
  const daily = findOfferByCode(norm);
  if (daily) {
    return {
      code: daily.code,
      label: daily.title,
      detail: daily.description,
      minSubtotal: daily.minSubtotal,
      compute: daily.compute,
    };
  }
  return STATIC_EXTRA[norm];
}

const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm UPI', 'BHIM', 'UPI ID'];
const WALLET_APPS = [
  { name: 'Paytm Wallet', balance: '₹1,240' },
  { name: 'Amazon Pay', balance: '₹860' },
  { name: 'MobiKwik', balance: '₹420' },
];
const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra'];

const rs = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

const BagIllustration = () => (
  <svg viewBox="0 0 80 80" width="76" height="76" aria-hidden="true" fill="none">
    <circle cx="40" cy="40" r="36" fill="currentColor" opacity="0.09" />
    <path d="M24 31h32l-3 27a4 4 0 0 1-4 3.5H31a4 4 0 0 1-4-3.5l-3-27Z" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
    <path d="M31 31v-3a9 9 0 0 1 18 0v3" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="34" cy="44" r="2" fill="currentColor" />
    <circle cx="46" cy="44" r="2" fill="currentColor" />
    <path d="M35 51c1.5 1.8 3.2 2.6 5 2.6s3.5-.8 5-2.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

const TrashIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const MapPinIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const TagIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" />
    <path d="M7 7h.01" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export default function CartPage({
  cart,
  onChange,
  profile,
  onAskGenie,
  onBrowseRestaurants,
  onChangeAddress,
  onOrderPlaced,
  walletCoins = 0,
  defaultRedeemCoins = false,
  onOrderCoins,
  onOpenPage,
  onSelectCity,
}: {
  cart: Cart | null;
  onChange: (c: Cart) => void;
  profile: Profile | null;
  onAskGenie: () => void;
  onBrowseRestaurants: () => void;
  onChangeAddress: () => void;
  onOrderPlaced: () => void;
  walletCoins?: number;
  defaultRedeemCoins?: boolean;
  onOrderCoins?: (redeemed: boolean) => void;
  onOpenPage?: (slug: FooterSlug) => void;
  onSelectCity?: (city: string) => void;
}) {
  const [defaultAddress, setDefaultAddress] = useState<Address | null>(null);
  const [instructions, setInstructions] = useState(() => {
    try { return localStorage.getItem('twiggy_cart_notes') ?? ''; } catch { return ''; }
  });
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [useCoins, setUseCoins] = useState(defaultRedeemCoins && walletCoins > 0);
  const [busyItem, setBusyItem] = useState<number | null>(null);

  // Payment state
  const [payMethod, setPayMethod] = useState<PayMethod>('upi');
  const [upiApp, setUpiApp] = useState('Google Pay');
  const [upiId, setUpiId] = useState('');
  const [cardNum, setCardNum] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [walletApp, setWalletApp] = useState('Paytm Wallet');
  const [bank, setBank] = useState('HDFC Bank');

  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastState>(null);

  useEffect(() => {
    if (defaultRedeemCoins && walletCoins > 0) setUseCoins(true);
    if (walletCoins <= 0 && useCoins) setUseCoins(false);
  }, [defaultRedeemCoins, walletCoins, useCoins]);

  const showToast = (message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind, id: Date.now() });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    api.addresses()
      .then((rows) => setDefaultAddress(rows.find((r) => r.is_default) ?? rows[0] ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    try { localStorage.setItem('twiggy_cart_notes', instructions); } catch { /* ignore */ }
  }, [instructions]);

  const items = cart?.items ?? [];
  const todayOffer = useMemo(() => getTodayOffer(), []);
  const activePromoInfo = appliedPromo ? resolvePromo(appliedPromo) : undefined;
  const isCod = payMethod === 'cod';
  const hasWelcome10 = appliedPromo === 'WELCOME10';

  // Exact transparent 9-step bill calculation (never negative or NaN)
  const bill = useMemo(() => {
    const itemTotal = items.reduce((sum, i) => sum + (Number(i.unit_rupees) || 0) * (Number(i.qty) || 0), 0);
    const hasItems = itemTotal > 0;
    const isFreeDelivery = hasItems && (itemTotal >= 299 || hasWelcome10);
    const deliveryFee = !hasItems ? 0 : isFreeDelivery ? 0 : 40;
    const deliverySaved = !hasItems ? 0 : isFreeDelivery ? 40 : 0;
    const packagingFee = hasItems ? 15 : 0;
    const platformFee = hasItems ? 5 : 0;

    let couponDiscount = 0;
    let couponBlockedByCod = false;
    if (appliedPromo && activePromoInfo && itemTotal >= activePromoInfo.minSubtotal) {
      if (activePromoInfo.prepaidOnly && isCod) {
        couponBlockedByCod = true;
        couponDiscount = 0;
      } else {
        couponDiscount = Math.max(0, Math.min(itemTotal, Number(activePromoInfo.compute(itemTotal, deliveryFee)) || 0));
      }
    }

    const maxRedeemableCoins = Math.max(
      0,
      Math.min(Math.floor(walletCoins), Math.floor(itemTotal * 0.2), Math.max(0, Math.floor(itemTotal - couponDiscount))),
    );
    const coinsDiscount = useCoins ? maxRedeemableCoins : 0;

    const discountedFood = Math.max(0, itemTotal - couponDiscount - coinsDiscount);
    const taxableAmount = discountedFood + packagingFee;
    const gst = hasItems ? Math.round(taxableAmount * 0.05) : 0;
    const grandTotal = hasItems ? Math.max(0, discountedFood + packagingFee + deliveryFee + platformFee + gst) : 0;
    const totalSavings = couponDiscount + coinsDiscount + deliverySaved;

    return {
      itemTotal,
      deliveryFee,
      deliverySaved,
      isFreeDelivery,
      packagingFee,
      platformFee,
      couponDiscount,
      couponBlockedByCod,
      maxRedeemableCoins,
      coinsDiscount,
      taxableAmount,
      gst,
      grandTotal,
      totalSavings,
    };
  }, [items, appliedPromo, activePromoInfo, isCod, hasWelcome10, walletCoins, useCoins]);

  async function increment(itemId: number, name: string, currentQty: number) {
    if (currentQty >= 10) { showToast('Maximum 10 of the same item per order.', 'error'); return; }
    setBusyItem(itemId);
    setError('');
    try {
      const next = await api.addCartItem(itemId, 1);
      onChange(next);
      showToast(`Updated ${name} quantity to ${currentQty + 1}.`);
    } catch (e: any) {
      const msg = e.message ?? 'Could not update quantity';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusyItem(null);
    }
  }

  async function decrement(itemId: number, name: string, currentQty: number) {
    setBusyItem(itemId);
    setError('');
    try {
      const next = await api.removeItem(itemId, 1);
      onChange(next);
      showToast(currentQty <= 1 ? `Removed ${name} from cart.` : `Updated ${name} quantity to ${currentQty - 1}.`);
    } catch (e: any) {
      const msg = e.message ?? 'Could not update quantity';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusyItem(null);
    }
  }

  async function removeAll(itemId: number, name: string) {
    setBusyItem(itemId);
    setError('');
    try {
      const next = await api.removeItem(itemId);
      onChange(next);
      showToast(`Removed ${name} from cart.`);
    } catch (e: any) {
      const msg = e.message ?? 'Could not remove item';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusyItem(null);
    }
  }

  async function handleClear() {
    setError('');
    try {
      const next = await api.clearCart();
      onChange(next);
      setAppliedPromo(null);
      showToast('Cart cleared.');
    } catch (e: any) {
      showToast(e.message ?? 'Could not clear cart', 'error');
    }
  }

  function applyPromo(explicitCode?: string) {
    const code = (explicitCode ?? promoInput).trim().toUpperCase();
    if (!code) return;
    const rule = resolvePromo(code);
    if (!rule) {
      showToast(`Invalid promo code. Try UPI75, CARD150, WELCOME10 or ${todayOffer.code}.`, 'error');
      return;
    }
    if (bill.itemTotal < rule.minSubtotal) {
      showToast(`Add ₹${Math.ceil(rule.minSubtotal - bill.itemTotal)} more to unlock ${code}!`, 'error');
      return;
    }
    if (rule.prepaidOnly && payMethod === 'cod') {
      showToast(`${code} is valid on prepaid orders only. Switch to ${rule.forMethod?.toUpperCase() ?? 'UPI/Card'}.`, 'error');
      return;
    }
    if (rule.forMethod && payMethod !== rule.forMethod) {
      setPayMethod(rule.forMethod);
    }
    setAppliedPromo(code);
    setPromoInput('');
    showToast(`Offer ${code} applied — ${rule.label}!`);
  }

  function validatePayment(): string | null {
    if (payMethod === 'upi' && upiApp === 'UPI ID') {
      if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim())) return 'Enter a valid UPI ID (e.g. name@upi).';
    }
    if (payMethod === 'card') {
      if (cardNum.replace(/\D/g, '').length < 12) return 'Enter a valid demo card number (12–16 digits).';
      if (!/^\d{2}\/\d{2}$/.test(cardExp.trim())) return 'Enter expiry as MM/YY (e.g. 08/28).';
      if (cardCvv.replace(/\D/g, '').length < 3) return 'Enter a valid 3-digit CVV.';
      if (!cardName.trim()) return 'Enter name on card.';
    }
    return null;
  }

  async function placeOrder() {
    const payErr = validatePayment();
    if (payErr) {
      setError(payErr);
      showToast(payErr, 'error');
      return;
    }
    setPlacing(true);
    setError('');
    try {
      // Smooth 1s demo payment processing indicator
      await new Promise((r) => setTimeout(r, 950));

      const p = await api.preview().catch(async (e) => {
        const line = e.code === 'ADDRESS_REQUIRED' && window.prompt('Delivery address (house, street, area)');
        if (!line || !profile) throw e;
        await api.addAddress(line, profile.city);
        return api.preview();
      });
      const restName = p.cart.restaurant?.name ?? 'your restaurant';
      const etaMin = p.cart.eta_min ?? 28;
      if (!window.confirm(`Confirm order via ${isCod ? 'Cash on Delivery' : payMethod.toUpperCase()} for ${rs(bill.grandTotal)} to ${p.address}?`)) {
        setPlacing(false);
        return;
      }
      try {
        await api.placeOrder(p.confirmation_id);
      } catch (e: any) {
        if (e.code !== 'HIGH_VALUE_CONFIRMATION' || !window.confirm(`This order is above ₹2000. Confirm ${rs(bill.grandTotal)} again?`)) throw e;
        await api.placeOrder(e.details.confirmation_id);
      }

      const confirmWish = `${orderConfirmMessage(profile?.name ?? 'Friend', restName, etaMin)}${bill.totalSavings > 0 ? ` You saved ₹${bill.totalSavings}!` : ''}`;
      speakText(confirmWish);

      setAppliedPromo(null);
      onOrderCoins?.(bill.coinsDiscount > 0);
      setUseCoins(false);
      setInstructions('');
      try { localStorage.removeItem('twiggy_cart_notes'); } catch { /* ignore */ }
      onChange(await api.cart());
      showToast(`Order confirmed! Paid ${rs(bill.grandTotal)}${bill.totalSavings > 0 ? ` · Saved ${rs(bill.totalSavings)}` : ''}.`);
      setTimeout(onOrderPlaced, 1200);
    } catch (e: any) {
      const msg = e.message ?? 'Could not place order';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setPlacing(false);
    }
  }

  const safetyTags = profile
    ? [profile.vegetarian && 'vegetarian', ...profile.excludedAllergens.map((a) => `no ${a.replace('_', ' ')}`)].filter(Boolean)
    : [];

  return (
    <section className="contentpane crt-page" aria-label="Your cart">
      {toast && (
        <div className={`pf-toast ${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'} aria-live="polite">
          <span className="pf-toast-icon">{toast.kind === 'error' ? '!' : <CheckIcon />}</span>
          <span>{toast.message}</span>
          <button type="button" className="pf-toast-close" onClick={() => setToast(null)} aria-label="Dismiss">&times;</button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="crt-empty-wrap">
          <div className="crt-empty-card">
            <div className="crt-empty-art"><BagIllustration /></div>
            <h1>Your cart is empty</h1>
            <p className="hint">Ask Genie for a dish and it will show up on this slip.</p>
            <div className="crt-empty-actions">
              <button type="button" className="pf-primary" onClick={onAskGenie}>Ask Genie</button>
              <button type="button" className="ord-outline-btn crt-secondary-cta" onClick={onBrowseRestaurants}>Browse Restaurants</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="crt-shell">
          <header className="crt-page-head">
            <div>
              <h1>Your Cart &amp; Checkout</h1>
              <p className="hint">{cart!.item_count} {cart!.item_count === 1 ? 'item' : 'items'} from <strong>{cart!.restaurant?.name}</strong></p>
            </div>
          </header>

          {error && <p className="error pf-error" role="alert">{error}</p>}

          <div className="crt-grid">
            {/* ---------- Left Column (65%): Cart Items ---------- */}
            <div className="crt-left">
              <div className="pf-card crt-items-card">
                <div className="crt-rest-head">
                  <div>
                    <h2>{cart!.restaurant?.name}</h2>
                    {cart!.eta_min != null && (
                      <span className="crt-eta-chip"><ClockIcon /> ~{cart!.eta_min} min delivery</span>
                    )}
                  </div>
                  <button type="button" className="ord-cancel-btn crt-clear-btn" onClick={handleClear}>Clear Cart</button>
                </div>

                <ul className="crt-items-list">
                  {items.map((item) => {
                    const busy = busyItem === item.item_id;
                    return (
                      <li key={item.item_id} className="crt-item-row">
                        <div className="crt-item-info">
                          <div className="crt-item-thumb-wrap">
                            <img className="crt-item-thumb" src={getDishImage(item.name, item.is_veg)} alt={item.name} loading="lazy" />
                            <span className={`vegmark crt-item-veg ${item.is_veg ? 'veg' : 'nonveg'}`} role="img" aria-label={item.is_veg ? 'Vegetarian' : 'Non-vegetarian'} />
                          </div>
                          <div className="crt-item-text">
                            <strong>{item.name}</strong>
                            <small>{rs(item.unit_rupees)} each</small>
                          </div>
                        </div>

                        <div className="crt-item-controls">
                          <div className="crt-stepper" role="group" aria-label={`Quantity for ${item.name}`}>
                            <button type="button" disabled={busy} onClick={() => decrement(item.item_id, item.name, item.qty)} aria-label={`Decrease quantity of ${item.name}`}>−</button>
                            <span aria-live="polite">{item.qty}</span>
                            <button type="button" disabled={busy || item.qty >= 10} onClick={() => increment(item.item_id, item.name, item.qty)} aria-label={`Increase quantity of ${item.name}`}>+</button>
                          </div>
                          <strong className="crt-item-sub">{rs(item.line_rupees)}</strong>
                          <button type="button" className="crt-trash-btn" disabled={busy} onClick={() => removeAll(item.item_id, item.name)} aria-label={`Remove ${item.name}`}>
                            <TrashIcon />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {safetyTags.length > 0 && (
                  <p className="crt-safety-bar"><CheckIcon /><span>Safety checked: {safetyTags.join(', ')}</span></p>
                )}

                <div className="crt-notes-wrap">
                  <label htmlFor="cart-instructions" className="hint">Cooking instructions (optional)</label>
                  <input
                    id="cart-instructions"
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Add cooking instructions (e.g. less spicy, no extra oil)..."
                  />
                </div>

                <div className="crt-more-row">
                  <button type="button" className="link crt-more-link" onClick={onBrowseRestaurants}>
                    Missed something? Add more items →
                  </button>
                </div>
              </div>

              {/* ---------- Payment Methods Card (Left bottom for spacious UX) ---------- */}
              <div className="pf-card pay-card" aria-label="Payment method">
                <div className="pay-card-head">
                  <h2>Payment Method</h2>
                  <span className="hint">Secure demo checkout</span>
                </div>

                <div className="pay-options">
                  {/* 1. UPI */}
                  <div className={`pay-opt ${payMethod === 'upi' ? 'on' : ''}`}>
                    <label className="pay-opt-head">
                      <input type="radio" name="payMethod" checked={payMethod === 'upi'} onChange={() => setPayMethod('upi')} />
                      <span className="pay-opt-title">
                        <strong>UPI (Recommended)</strong>
                        <small>Google Pay, PhonePe, Paytm, BHIM</small>
                      </span>
                      <span className="pay-offer-pill">FLAT ₹75 OFF</span>
                    </label>
                    {payMethod === 'upi' && (
                      <div className="pay-opt-body">
                        <div className="pay-chips">
                          {UPI_APPS.map((app) => (
                            <button key={app} type="button" className={`cr-pill ${upiApp === app ? 'on' : ''}`} onClick={() => setUpiApp(app)}>
                              {app}
                            </button>
                          ))}
                        </div>
                        {upiApp === 'UPI ID' && (
                          <input className="fp-input" placeholder="e.g. priya@okaxis" value={upiId} onChange={(e) => setUpiId(e.target.value)} />
                        )}
                      </div>
                    )}
                  </div>

                  {/* 2. Credit / Debit Cards */}
                  <div className={`pay-opt ${payMethod === 'card' ? 'on' : ''}`}>
                    <label className="pay-opt-head">
                      <input type="radio" name="payMethod" checked={payMethod === 'card'} onChange={() => setPayMethod('card')} />
                      <span className="pay-opt-title">
                        <strong>Credit / Debit Cards</strong>
                        <small>HDFC, ICICI, SBI, Axis &amp; more</small>
                      </span>
                      <span className="pay-offer-pill">15% OFF</span>
                    </label>
                    {payMethod === 'card' && (
                      <div className="pay-opt-body pay-card-inputs">
                        <input className="fp-input" placeholder="Card Number (demo)" maxLength={19} value={cardNum} onChange={(e) => setCardNum(e.target.value)} />
                        <div className="pay-card-row">
                          <input className="fp-input" placeholder="MM/YY" maxLength={5} value={cardExp} onChange={(e) => setCardExp(e.target.value)} />
                          <input className="fp-input" placeholder="CVV" maxLength={4} value={cardCvv} onChange={(e) => setCardCvv(e.target.value)} />
                        </div>
                        <input className="fp-input" placeholder="Name on Card" value={cardName} onChange={(e) => setCardName(e.target.value)} />
                      </div>
                    )}
                  </div>

                  {/* 3. Wallets */}
                  <div className={`pay-opt ${payMethod === 'wallet' ? 'on' : ''}`}>
                    <label className="pay-opt-head">
                      <input type="radio" name="payMethod" checked={payMethod === 'wallet'} onChange={() => setPayMethod('wallet')} />
                      <span className="pay-opt-title">
                        <strong>Wallets</strong>
                        <small>Paytm, Amazon Pay, MobiKwik</small>
                      </span>
                    </label>
                    {payMethod === 'wallet' && (
                      <div className="pay-opt-body pay-chips">
                        {WALLET_APPS.map((w) => (
                          <button key={w.name} type="button" className={`cr-pill ${walletApp === w.name ? 'on' : ''}`} onClick={() => setWalletApp(w.name)}>
                            {w.name} · {w.balance}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 4. Net Banking */}
                  <div className={`pay-opt ${payMethod === 'netbanking' ? 'on' : ''}`}>
                    <label className="pay-opt-head">
                      <input type="radio" name="payMethod" checked={payMethod === 'netbanking'} onChange={() => setPayMethod('netbanking')} />
                      <span className="pay-opt-title">
                        <strong>Net Banking</strong>
                        <small>All major Indian banks</small>
                      </span>
                    </label>
                    {payMethod === 'netbanking' && (
                      <div className="pay-opt-body">
                        <select className="fp-input" value={bank} onChange={(e) => setBank(e.target.value)}>
                          {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* 5. Cash on Delivery */}
                  <div className={`pay-opt ${payMethod === 'cod' ? 'on' : ''}`}>
                    <label className="pay-opt-head">
                      <input type="radio" name="payMethod" checked={payMethod === 'cod'} onChange={() => setPayMethod('cod')} />
                      <span className="pay-opt-title">
                        <strong>Cash on Delivery (COD)</strong>
                        <small>Prepaid promo codes (UPI75, CARD150) apply only to online orders</small>
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* ---------- Right Column (35%): Sticky Offers, Coins & Bill Summary ---------- */}
            <aside className="crt-right" aria-label="Offers and bill summary">
              <div className="pf-card crt-summary-card">
                <h2>Apply Offer &amp; Coins</h2>

                {/* Promo code input */}
                <div className="crt-promo-wrap">
                  <div className="crt-promo-row">
                    <div className="crt-promo-input">
                      <TagIcon />
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } }}
                        placeholder={`Enter code (${todayOffer.code})`}
                        aria-label="Coupon or promo code"
                      />
                    </div>
                    <button type="button" className="ord-outline-btn crt-apply-btn" onClick={() => applyPromo()}>Apply</button>
                  </div>

                  {/* Available Offers pills */}
                  <div className="pay-offer-list">
                    {CORE_OFFERS.map((offer) => {
                      const active = appliedPromo === offer.code;
                      const matchPay = offer.forMethod && offer.forMethod === payMethod;
                      const shortfall = Math.max(0, Math.ceil(offer.minSubtotal - bill.itemTotal));
                      return (
                        <div key={offer.code} className={`pay-offer-card ${active ? 'active' : ''} ${matchPay ? 'highlight' : ''}`}>
                          <div>
                            <strong>{offer.code}</strong> — <span>{offer.label}</span>
                            <small>
                              {shortfall > 0
                                ? `Add ₹${shortfall} more to unlock ${offer.code}!`
                                : offer.detail}
                            </small>
                          </div>
                          {active ? (
                            <button type="button" className="pay-offer-rm" onClick={() => setAppliedPromo(null)}>Remove</button>
                          ) : (
                            <button type="button" className="pay-offer-ap" onClick={() => applyPromo(offer.code)}>Apply</button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {appliedPromo !== todayOffer.code && (
                    <button type="button" className="crt-today-chip" onClick={() => applyPromo(todayOffer.code)}>
                      <span>✨ Today: <strong>{todayOffer.code}</strong> — {todayOffer.description}</span>
                      <span className="crt-today-tap">Apply</span>
                    </button>
                  )}
                  {bill.couponBlockedByCod && (
                    <p className="pay-cod-warn">Online offer <strong>{appliedPromo}</strong> paused on COD. Switch to prepaid to save!</p>
                  )}
                </div>

                {/* Coins redemption toggle */}
                <div className="pay-coins-box">
                  <div className="pay-coins-top">
                    <span>🪙 Available: <strong>{walletCoins} Coins = ₹{walletCoins}</strong></span>
                    <small>1 Coin = ₹1</small>
                  </div>
                  <label className={`crt-coin-toggle ${useCoins ? 'on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={useCoins}
                      disabled={bill.maxRedeemableCoins <= 0}
                      onChange={(e) => setUseCoins(e.target.checked)}
                    />
                    <span>
                      {bill.maxRedeemableCoins > 0
                        ? `Use ${bill.maxRedeemableCoins} Coins (−₹${bill.maxRedeemableCoins})`
                        : 'No redeemable coins yet'}
                    </span>
                    <small>max 20% of food</small>
                  </label>
                </div>

                {/* Transparent Line-by-Line Bill Summary */}
                <div className="pay-bill-head">
                  <h2>Bill Details</h2>
                </div>
                <dl className="crt-bill">
                  <div>
                    <dt>Item Total <small className="bill-sub">Price × Qty</small></dt>
                    <dd>{rs(bill.itemTotal)}</dd>
                  </div>
                  <div>
                    <dt>Delivery Partner Fee <small className="bill-sub">Free on orders ≥ ₹299</small></dt>
                    <dd>
                      {bill.isFreeDelivery ? (
                        <span className="bill-free"><s className="bill-strike">₹40</s> FREE</span>
                      ) : rs(bill.deliveryFee)}
                    </dd>
                  </div>
                  <div>
                    <dt>Restaurant Packaging <small className="bill-sub">Hygienic packaging fee</small></dt>
                    <dd>{rs(bill.packagingFee)}</dd>
                  </div>
                  <div>
                    <dt>Platform Fee <small className="bill-sub">AI allergy checks &amp; live tracking</small></dt>
                    <dd>{rs(bill.platformFee)}</dd>
                  </div>
                  {bill.couponDiscount > 0 && (
                    <div className="crt-bill-disc">
                      <dt>
                        Coupon ({appliedPromo}){' '}
                        <button type="button" className="link bill-rm-link" onClick={() => setAppliedPromo(null)}>Remove</button>
                      </dt>
                      <dd>−{rs(bill.couponDiscount)}</dd>
                    </div>
                  )}
                  {bill.coinsDiscount > 0 && (
                    <div className="crt-bill-disc">
                      <dt>{bill.coinsDiscount} Coins Redeemed</dt>
                      <dd>−{rs(bill.coinsDiscount)}</dd>
                    </div>
                  )}
                  <div>
                    <dt>GST &amp; Taxes (5%) <small className="bill-sub">5% on ₹{bill.taxableAmount} (food + packaging)</small></dt>
                    <dd>{rs(bill.gst)}</dd>
                  </div>
                  <div className="crt-bill-grand">
                    <dt>Grand Total (To Pay)</dt>
                    <dd>{rs(bill.grandTotal)}</dd>
                  </div>
                </dl>

                {bill.totalSavings > 0 && (
                  <div className="pay-savings-banner" role="status">
                    🎉 You are saving <strong>{rs(bill.totalSavings)}</strong> on this order!
                    <small>
                      {[
                        bill.couponDiscount > 0 && `Coupon ${rs(bill.couponDiscount)}`,
                        bill.coinsDiscount > 0 && `Coins ${rs(bill.coinsDiscount)}`,
                        bill.deliverySaved > 0 && `Delivery ${rs(bill.deliverySaved)}`,
                      ].filter(Boolean).join(' + ')}
                    </small>
                  </div>
                )}

                {/* Delivery Address Preview */}
                <div className="crt-addr-box">
                  <div className="crt-addr-head">
                    <span><MapPinIcon /> Delivery Address</span>
                    <button type="button" className="link" onClick={onChangeAddress}>Change</button>
                  </div>
                  <p>
                    {defaultAddress
                      ? `${defaultAddress.line}, ${defaultAddress.city}`
                      : `No saved address yet${profile?.city ? ` (${profile.city})` : ''}. Add one on Profile or during checkout.`}
                  </p>
                </div>

                <button type="button" className="pf-primary crt-checkout-btn" disabled={placing} onClick={placeOrder}>
                  {placing ? (
                    <span>Processing payment…</span>
                  ) : isCod ? (
                    <span>Place Order (Cash on Delivery) — {rs(bill.grandTotal)}</span>
                  ) : (
                    <span>Pay {rs(bill.grandTotal)} &amp; Place Order</span>
                  )}
                </button>
              </div>
            </aside>
          </div>
        </div>
      )}
      <Footer onSelectCity={(c) => onSelectCity ? onSelectCity(c) : onBrowseRestaurants()} onNavigate={(t) => { if (t === 'chat') onAskGenie(); else if (t === 'restaurants') onBrowseRestaurants(); else if (t === 'profile') onChangeAddress(); else if (t === 'orders') onOrderPlaced(); }} onOpenPage={onOpenPage} />
    </section>
  );
}
