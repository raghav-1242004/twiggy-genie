import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { getTodayOffer, WEEKLY_OFFERS } from '../dailyOffers';
import Footer from './Footer';
import PartnerOnboardingForm from './PartnerOnboardingForm';

export type FooterSlug =
  | 'about'
  | 'pro'
  | 'careers'
  | 'team'
  | 'partner-offers'
  | 'help'
  | 'partner'
  | 'ride'
  | 'terms'
  | 'cookies'
  | 'privacy'
  | 'explore'
  | 'stories'
  | 'offers';

type RoleDept = 'All' | 'Engineering' | 'AI / ML' | 'Growth' | 'Operations';
type OfferCat = 'All Offers' | 'UPI & Cashback' | 'Bank Cards' | 'Combos' | 'First Order';

const OPEN_ROLES: { id: string; title: string; dept: Exclude<RoleDept, 'All'>; loc: string; mode: string; type: string; summary: string }[] = [
  { id: 'fe', title: 'Frontend Engineer (React / TypeScript)', dept: 'Engineering', loc: 'Gurugram', mode: 'Hybrid', type: 'Full-time', summary: 'Craft fast, accessible interfaces for web ordering, maps, and live AI chat.' },
  { id: 'ai', title: 'AI / ML Engineer (MCP & Agents)', dept: 'AI / ML', loc: 'Bengaluru', mode: 'Hybrid', type: 'Full-time', summary: 'Build reliable tool-calling food agents with strict dietary & allergy guardrails.' },
  { id: 'gm', title: 'Growth Marketer', dept: 'Growth', loc: 'Lucknow', mode: 'On-site', type: 'Full-time', summary: 'Lead city launches, day-wise offer campaigns, and restaurant partnerships across UP.' },
  { id: 'ops', title: 'Delivery Operations Lead', dept: 'Operations', loc: 'Delhi NCR', mode: 'On-site', type: 'Full-time', summary: 'Optimize rider routing, ETA accuracy, and partner onboarding at scale.' },
];

const PARTNER_DEALS: { brand: string; category: Exclude<OfferCat, 'All Offers'>; title: string; desc: string; terms: string; code: string }[] = [
  { brand: 'UPI Instant Cashback', category: 'UPI & Cashback', title: 'Flat ₹75 OFF via any UPI app', desc: 'Orders above ₹299 with BHIM, PhonePe, or Google Pay.', terms: 'Min. order ₹299 · Valid once per day', code: 'UPI75' },
  { brand: 'HDFC & ICICI Cards', category: 'Bank Cards', title: '15% Instant Discount up to ₹150', desc: 'Twice per user every weekend on orders above ₹499.', terms: 'Min. order ₹499 · Weekends only', code: 'CARD150' },
  { brand: 'Cloud Kitchen Combo', category: 'Combos', title: 'Free Dessert with Family Thali', desc: 'Free Gulab Jamun with any Deluxe or Family Thali.', terms: 'Selected partner kitchens', code: 'THALIFREE' },
  { brand: 'Genie First Order', category: 'First Order', title: '10% OFF + Free Delivery', desc: 'Welcome offer for new accounts across 340+ Indian cities.', terms: 'Valid on 1st order · Max ₹100 off', code: 'WELCOME10' },
];

const PRO_FAQS = [
  { q: 'Can I cancel anytime?', a: 'Yes! There are zero lock-ins. You can pause or cancel Twiggy Genie Pro at any time from your Profile settings.' },
  { q: 'Do Double Coins apply to the Spin wheel?', a: 'Yes! Pro members earn 2× Twiggy Coins on both eligible food orders and every Daily Spin wheel reward.' },
  { q: 'How does Free Delivery work?', a: 'All orders above ₹149 from partnered restaurants, cloud kitchens, and tiffin services automatically waive the ₹25 delivery fee.' },
  { q: 'How do Unlimited AI Allergy Scans work?', a: 'Pro members get priority access to Genie chat with real-time server-side allergen verification across 1,111+ menus.' },
];

const FAQS = [
  { q: 'How does Genie check for allergies and diet safety?', a: 'Every dish returned in search, recommendations, and checkout is checked against your saved vegetarian/Jain preference and allergen exclusions on the server. Dishes with missing allergen data fail closed for safety.' },
  { q: 'How do I cancel an order or request a refund?', a: 'You can cancel an order directly from the My Orders page while its status is Placed or Accepted. Refunds for demo/UPI orders are initiated immediately back to the original payment method.' },
  { q: 'How do Daily Spin coins work and when do they expire?', a: 'You get 1 free spin every day from the top bar. Coins collected from the spin wheel stay valid for 4 days from the time earned. Collect 50 coins to unlock ₹50 OFF inside Cart Checkout.' },
  { q: 'Do promo codes stack with Twiggy Coins?', a: 'Yes! On the Cart Bill Summary preview, you can combine today’s daily offer code with the 50 Coins (−₹50) toggle.' },
  { q: 'How accurate is Live Order Tracking?', a: 'Track Order opens the Leaflet Map in Live Tracking mode, displaying Restaurant, Delivery Partner, and Home markers with live route progress, remaining distance, and dynamic ETA.' },
];

const STORIES = [
  {
    id: 'nut-free',
    title: 'How to Order Safely with Nut & Dairy Allergies',
    tag: 'Nutrition & Safety',
    readTime: '3 min read',
    image: '/dishes/thali.jpg',
    excerpt: 'Why hidden cashews and ghee sneak into restaurant gravies — and how automated fail-closed checks protect you.',
    body: 'Many rich Indian gravies use cashew paste or peanut oil for texture, while breads are often brushed with ghee. Twiggy Genie cross-checks every dish against your saved profile before showing it or adding it to your cart. If a restaurant omits allergen metadata, our safety engine automatically flags or hides the item instead of guessing.',
  },
  {
    id: 'up-kitchens',
    title: 'Rise of Home-Style Cloud Kitchens Across UP',
    tag: 'Food Culture',
    readTime: '4 min read',
    image: '/dishes/dal-tadka.jpg',
    excerpt: 'From Sitapur to Lucknow and Prayagraj, local tiffin kitchens are redefining everyday comfort food.',
    body: 'Across Tier-2 and Tier-3 cities in Uttar Pradesh, family-run cloud kitchens and tiffin services are serving fresh, affordable dal tadka, seasonal sabzis, and homestyle thalis within 20 minutes. By partnering directly with local kitchens, Twiggy Genie brings neighborhood favorites online alongside major city restaurants.',
  },
  {
    id: 'biryani-map',
    title: 'Biryani Trails: Lucknowi vs Hyderabadi Dum',
    tag: 'Regional Guide',
    readTime: '5 min read',
    image: '/dishes/biryani.jpg',
    excerpt: 'Subtle saffron-scented Awadhi rice meets fiery spiced Deccan layers — discover which style fits your mood.',
    body: 'Awadhi (Lucknowi) biryani focuses on delicate aromatic spices, floral saffron, and gentle dum cooking. Hyderabadi biryani turns up the heat with bold layered masalas, fried birista onions, and fresh mint. Ask Genie for "spicy biryani under ₹300" and compare real options across your city.',
  },
  {
    id: 'balanced-thali',
    title: 'Building a Light, Balanced Lunch Under ₹200',
    tag: 'Smart Eating',
    readTime: '3 min read',
    image: '/dishes/dosa-idli.jpg',
    excerpt: 'Protein-rich idli sambar, dal chawal bowls, and fresh salads that keep your afternoon energy steady.',
    body: 'Ordering lunch doesn’t have to mean heavy afternoon sluggishness. Fermented South Indian classics like Idli Sambar and Masala Dosa, or comforting Dal Chawal bowls, offer balanced carbs, plant protein, and quick delivery — all easily filtered by price and ETA in Twiggy Genie.',
  },
];

const LEGAL_CONTENT: Record<'terms' | 'cookies' | 'privacy', { title: string; subtitle: string; sections: { h: string; p: string }[] }> = {
  terms: {
    title: 'Terms & Conditions',
    subtitle: 'Rules governing your use of the Twiggy Genie food ordering platform.',
    sections: [
      { h: '1. Platform Role', p: 'Twiggy Genie connects diners with partnered restaurants, cloud kitchens, and tiffin services across India. Menu availability, pricing, and preparation times are maintained by respective partners.' },
      { h: '2. Account Responsibility', p: 'Users must provide accurate profile details, dietary preferences, and delivery addresses. You are responsible for maintaining the confidentiality of your sign-in credentials.' },
      { h: '3. Orders, Cancellations & Confirmation', p: 'Every order requires explicit confirmation via preview before placement. Orders above ₹2,000 require an extra safety confirmation step. Cancellations are allowed while status is Placed or Accepted.' },
      { h: '4. Promotional Offers & Coins', p: 'Day-wise promo codes and Daily Spin coins are preview rewards subject to minimum order values and validity windows (spin coins expire 4 days after earning).' },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    subtitle: 'How Twiggy Genie uses browser storage to keep your experience fast and personal.',
    sections: [
      { h: '1. Essential Authentication', p: 'We store your session token locally so you remain signed in cleanly across page refreshes and live cart/order streams.' },
      { h: '2. Personalization Preferences', p: 'Your Light/Dark theme selection, saved favorite restaurants, profile photo preview, cooking instructions, and Daily Spin wallet state are saved in localStorage.' },
      { h: '3. Managing Storage', p: 'You can clear browser storage at any time from your browser settings or by signing out. Disabling storage may reset theme preferences and saved avatar previews.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How we protect your personal details, diet preferences, and order history.',
    sections: [
      { h: '1. Information We Collect', p: 'We store only the information needed to serve you: name, email, city, dietary/allergen preferences, saved delivery addresses, and order history.' },
      { h: '2. AI Agent & Safety Checks', p: 'When you chat with Genie, your saved diet and allergen exclusions are passed solely to enforce server-side food safety checks through our MCP endpoint.' },
      { h: '3. Location Usage', p: 'Browser geolocation is requested only when you click Locate Me on the Map page and is never stored or shared in the background.' },
      { h: '4. Your Control', p: 'You may update your diet, allergens, budget, and delivery addresses anytime inside the Profile page.' },
    ],
  },
};

export default function FooterPage({
  slug,
  onBack,
  onOpenPage,
  onSelectCity,
  onNavigate,
  onLaunchPrompt,
}: {
  slug: FooterSlug;
  onBack: () => void;
  onOpenPage: (s: FooterSlug) => void;
  onSelectCity: (city: string) => void;
  onNavigate: (tab: 'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart') => void;
  onLaunchPrompt: (prompt: string) => void;
}) {
  const topRef = useRef<HTMLElement>(null);
  const rolesRef = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState('');
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [proFaqOpen, setProFaqOpen] = useState<number | null>(0);
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [monthlyOrders, setMonthlyOrders] = useState(8);
  const [deptFilter, setDeptFilter] = useState<RoleDept>('All');
  const [offerFilter, setOfferFilter] = useState<OfferCat>('All Offers');
  const [copiedCode, setCopiedCode] = useState('');
  const [activeLegalIdx, setActiveLegalIdx] = useState(0);
  const [applyRole, setApplyRole] = useState<string | null>(null);
  const [activeStory, setActiveStory] = useState<(typeof STORIES)[number] | null>(null);
  const [founderPhoto, setFounderPhoto] = useState(() => {
    try { return localStorage.getItem('twiggy_founder_photo') || '/raghav-founder.jpg'; } catch { return '/raghav-founder.jpg'; }
  });
  const founderInputRef = useRef<HTMLInputElement>(null);
  const today = getTodayOffer();

  useEffect(() => {
    topRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setCopiedCode('');
    setActiveLegalIdx(0);
  }, [slug]);

  function clearLocalPrefs() {
    if (!window.confirm('Reset saved local preferences (theme, photo preview, cooking notes)? Your sign-in session will stay active.')) return;
    try {
      localStorage.removeItem('twiggy_theme');
      localStorage.removeItem('twiggy_theme_v2');
      localStorage.removeItem('twiggy_cart_notes');
      localStorage.removeItem('twiggy_founder_photo');
      setFounderPhoto('/raghav-founder.jpg');
    } catch { /* ignore */ }
    notify('Local preferences cleared safely.');
  }

  function handleLegalScroll() {
    if (slug !== 'terms' && slug !== 'cookies' && slug !== 'privacy') return;
    const sections = LEGAL_CONTENT[slug].sections;
    const container = topRef.current;
    if (!container) return;
    const cTop = container.getBoundingClientRect().top;
    let current = 0;
    sections.forEach((_, idx) => {
      const el = document.getElementById(`legal-sec-${slug}-${idx}`);
      if (el && el.getBoundingClientRect().top - cTop <= 160) current = idx;
    });
    setActiveLegalIdx(current);
  }

  function jumpToSection(idx: number) {
    setActiveLegalIdx(idx);
    document.getElementById(`legal-sec-${slug}-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  };

  async function copyCode(code: string) {
    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
    setCopiedCode(code);
    notify(`Promo code "${code}" copied!`);
    setTimeout(() => setCopiedCode((cur) => (cur === code ? '' : cur)), 2000);
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>, msg: string) {
    e.preventDefault();
    e.currentTarget.reset();
    notify(msg);
  }

  function handleFounderPhoto(file?: File) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      setFounderPhoto(reader.result);
      try { localStorage.setItem('twiggy_founder_photo', reader.result); } catch { /* ignore */ }
      notify('Founder photo updated.');
    };
    reader.readAsDataURL(file);
  }

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(q));
  }, [faqQuery]);

  const filteredRoles = useMemo(
    () => (deptFilter === 'All' ? OPEN_ROLES : OPEN_ROLES.filter((r) => r.dept === deptFilter)),
    [deptFilter],
  );

  const filteredOffers = useMemo(
    () => (offerFilter === 'All Offers' ? PARTNER_DEALS : PARTNER_DEALS.filter((o) => o.category === offerFilter)),
    [offerFilter],
  );

  // Pro savings calculation
  const proMonthlyCost = billing === 'monthly' ? 99 : 75;
  const deliverySaved = monthlyOrders * 25;
  const extraCoinsValue = monthlyOrders * 10 + 120; // extra 2x coins from orders + spins
  const totalBenefit = deliverySaved + extraCoinsValue;
  const netSaving = Math.max(0, totalBenefit - proMonthlyCost);

  const meta: Record<FooterSlug, { kicker: string; title: string; subtitle: string }> = {
    about: { kicker: 'COMPANY', title: 'About Twiggy Genie', subtitle: 'AI-powered food ordering with real-time diet & allergy safety checks across India.' },
    pro: { kicker: 'MEMBERSHIP', title: 'Twiggy Genie Pro', subtitle: 'Unlock Free Delivery, Double Coins, and Unlimited AI Allergy Scans.' },
    careers: { kicker: 'COMPANY', title: 'Build the Future of Safe Dining', subtitle: 'Join a fast-moving team shipping AI, design, and local delivery across India.' },
    team: { kicker: 'COMPANY', title: 'Meet the Founder', subtitle: 'The solo builder crafting AI-powered, allergy-safe food ordering across India.' },
    'partner-offers': { kicker: 'REWARDS', title: 'Partner Offers', subtitle: 'Bank, UPI, and restaurant combo discounts ready to apply in your cart.' },
    help: { kicker: 'SUPPORT', title: 'Help & Support', subtitle: 'Search quick answers or send our support team a message.' },
    partner: { kicker: 'FOR BUSINESSES', title: 'Partner With Us', subtitle: 'Grow your restaurant, cloud kitchen, or home tiffin service on Twiggy Genie.' },
    ride: { kicker: 'DELIVERY FLEET', title: 'Ride With Us', subtitle: 'Flexible hours, weekly payouts, and rider insurance across 340+ cities.' },
    terms: { kicker: 'LEGAL', title: 'Terms & Conditions', subtitle: 'Please read these terms carefully before using Twiggy Genie.' },
    cookies: { kicker: 'LEGAL', title: 'Cookie Policy', subtitle: 'Transparent details about browser storage and preferences.' },
    privacy: { kicker: 'LEGAL', title: 'Privacy Policy', subtitle: 'How we safeguard your account, diet preferences, and addresses.' },
    explore: { kicker: 'CURATED', title: 'Explore With Genie', subtitle: 'Handpicked food collections ready to search or order with one tap.' },
    stories: { kicker: 'EDITORIAL', title: 'Food Stories', subtitle: 'Regional guides, nutrition insights, and behind-the-scenes stories from Indian kitchens.' },
    offers: { kicker: 'DAILY DEALS', title: 'Offers & Deals Calendar', subtitle: 'A fresh day-wise discount unlocks automatically every day of the week.' },
  };

  const hero = meta[slug];

  return (
    <section ref={topRef} onScroll={handleLegalScroll} className="contentpane fp-page page-with-footer">
      {toast && (
        <div className="pf-toast success" role="status" aria-live="polite">
          <span className="pf-toast-icon">✓</span>
          <span>{toast}</span>
          <button type="button" className="pf-toast-close" onClick={() => setToast('')} aria-label="Dismiss">&times;</button>
        </div>
      )}

      <div className="fp-shell">
        <button type="button" className="fp-back" onClick={onBack}>← Back to Restaurants</button>

        {/* ---------- HERO SECTION ---------- */}
        {slug === 'about' ? (
          <header className="fp-hero fp-hero-split">
            <div className="fp-hero-text">
              <span className="fp-kicker">{hero.kicker}</span>
              <h1>{hero.title}</h1>
              <p>{hero.subtitle}</p>
            </div>
            <div className="fp-hero-visual" aria-hidden="true">
              <div className="fp-hero-logo-box">
                <img src="/twiggy-logo.png" alt="Twiggy Genie" width={64} height={64} className="fp-hero-logo-img" />
              </div>
              <span className="fp-hero-tag">✦ AI + Safety Verified</span>
            </div>
          </header>
        ) : (
          <header className="fp-hero">
            <span className="fp-kicker">{hero.kicker}</span>
            <h1>{hero.title}</h1>
            <p>{hero.subtitle}</p>

            {slug === 'pro' && (
              <div className="pro-billing-toggle" role="tablist" aria-label="Billing cycle">
                <button type="button" role="tab" aria-selected={billing === 'monthly'} className={billing === 'monthly' ? 'on' : ''} onClick={() => setBilling('monthly')}>
                  Monthly ₹99
                </button>
                <button type="button" role="tab" aria-selected={billing === 'annual'} className={billing === 'annual' ? 'on' : ''} onClick={() => setBilling('annual')}>
                  Annual ₹899 <span>Save 25%</span>
                </button>
              </div>
            )}

            {slug === 'careers' && (
              <div className="cr-hero-actions">
                <button type="button" className="cr-scroll-btn" onClick={() => rolesRef.current?.scrollIntoView({ behavior: 'smooth' })}>
                  View Open Roles ↓
                </button>
                <div className="cr-stat-strip">
                  <span>4 Open Roles</span>•<span>340+ Cities</span>•<span>Hybrid &amp; Remote Options</span>•<span>Generous Food Credits</span>
                </div>
              </div>
            )}

            {(slug === 'terms' || slug === 'cookies' || slug === 'privacy') && (
              <div className="lg-doc-hero-meta">
                <span className="fp-updated-badge">Last Updated: Dec 2026</span>
                <button type="button" className="lg-print-btn" onClick={() => window.print()}>
                  Print / Save PDF
                </button>
              </div>
            )}
          </header>
        )}

        {/* ---------- 1. ABOUT US ---------- */}
        {slug === 'about' && (
          <div className="fp-stack">
            <div className="fp-stats-grid">
              <div className="fp-stat-card">
                <span className="fp-stat-icon">🍽️</span>
                <strong>1,111+</strong>
                <span>Partnered Restaurants &amp; Kitchens</span>
              </div>
              <div className="fp-stat-card">
                <span className="fp-stat-icon">📍</span>
                <strong>340+</strong>
                <span>Indian Cities &amp; Districts</span>
              </div>
              <div className="fp-stat-card">
                <span className="fp-stat-icon">🛡️</span>
                <strong>100%</strong>
                <span>Automated Allergy Safety Checks</span>
              </div>
            </div>

            <div className="fp-card">
              <h2>How Genie Works</h2>
              <p className="hint">Three simple steps from craving to doorstep delivery.</p>
              <div className="fp-steps-flow">
                <div className="fp-step-card">
                  <div className="fp-step-top"><span>01</span><i>🎙️</i></div>
                  <h3>Say it naturally</h3>
                  <p>English or Hinglish — text or voice. Just ask like you would ask a friend.</p>
                </div>
                <span className="fp-step-arrow" aria-hidden="true">→</span>
                <div className="fp-step-card">
                  <div className="fp-step-top"><span>02</span><i>🛡️</i></div>
                  <h3>Safety verified</h3>
                  <p>Server-side check for diet, allergens, budget &amp; delivery ETA on every dish.</p>
                </div>
                <span className="fp-step-arrow" aria-hidden="true">→</span>
                <div className="fp-step-card">
                  <div className="fp-step-top"><span>03</span><i>🛵</i></div>
                  <h3>Live tracking</h3>
                  <p>Transparent totals &amp; live rider map tracking right to your home pin.</p>
                </div>
              </div>
            </div>

            <div className="fp-stack-sm">
              <h2 className="fp-section-title">Why Twiggy Genie?</h2>
              <div className="fp-stats-grid">
                <article className="fp-card fp-value-card">
                  <span className="fp-val-icon">🧬</span>
                  <h3>Zero Allergy Guesswork</h3>
                  <p className="hint">Ingredient-level safety verification instead of just Veg / Non-Veg labels.</p>
                </article>
                <article className="fp-card fp-value-card">
                  <span className="fp-val-icon">✨</span>
                  <h3>Voice-First Hinglish AI</h3>
                  <p className="hint">Order naturally by speaking in English or Hinglish like talking to a friend.</p>
                </article>
                <article className="fp-card fp-value-card">
                  <span className="fp-val-icon">🧾</span>
                  <h3>Fair &amp; Transparent</h3>
                  <p className="hint">Clear bills, Coins rewards &amp; support for real local tiffin and cloud kitchens.</p>
                </article>
              </div>
            </div>

            <div className="fp-cta-banner">
              <div>
                <h2>Ready to eat safely and smartly?</h2>
                <p>Chat with Genie now or browse 1,111+ verified restaurants across India.</p>
              </div>
              <div className="fp-cta-btns">
                <button type="button" className="pf-primary" onClick={() => onNavigate('chat')}>Ask Genie</button>
                <button type="button" className="fp-cta-outline" onClick={onBack}>Explore Restaurants</button>
              </div>
            </div>
          </div>
        )}

        {/* ---------- 2. TWIGGY GENIE PRO ---------- */}
        {slug === 'pro' && (
          <div className="fp-stack">
            <div className="fp-pricing-grid">
              <div className="fp-card fp-plan">
                <span className="fp-plan-tag">CURRENT PLAN</span>
                <h2>Free</h2>
                <div className="fp-price">₹0 <span>/ month</span></div>
                <ul className="fp-checklist">
                  <li>✓ Access to 1,111+ restaurants &amp; kitchens</li>
                  <li>✓ Standard diet &amp; allergen safety checks</li>
                  <li>✓ 1 Daily Spin coin reward per day</li>
                  <li>✓ Live map &amp; delivery tracking</li>
                </ul>
                <button type="button" className="ord-outline-btn" onClick={onBack}>Continue Free</button>
              </div>

              <div className="fp-card fp-plan featured">
                <span className="fp-plan-tag gold">MOST POPULAR</span>
                <h2>Twiggy Genie Pro</h2>
                <div className="fp-price">
                  {billing === 'monthly' ? (
                    <>₹99 <span>/ month</span></>
                  ) : (
                    <>₹75 <span>/ month billed annually (₹899/yr)</span></>
                  )}
                </div>
                <ul className="fp-checklist">
                  <li>🚚 <strong>Free Delivery</strong> on orders above ₹149</li>
                  <li>🪙 <strong>Double Coins (2×)</strong> on every order &amp; spin</li>
                  <li>🛡️ <strong>Unlimited AI Allergy Scans</strong> &amp; priority chat</li>
                  <li>🎉 Early access to weekend festival offers</li>
                </ul>
                <button type="button" className="pf-primary pro-cta-btn" onClick={() => notify(`Twiggy Genie Pro (${billing}) preview activated! (Demo)`)}>
                  {billing === 'monthly' ? 'Start Pro — ₹99/mo' : 'Start Pro — ₹899/yr'}
                </button>
              </div>
            </div>

            {/* Savings Calculator */}
            <div className="fp-card pro-calc-card">
              <div className="pro-calc-head">
                <div>
                  <h2>See How Much You Save</h2>
                  <p className="hint">How many orders do you place per month?</p>
                </div>
                <span className="pro-orders-pill">{monthlyOrders} orders / month</span>
              </div>
              <input
                type="range"
                className="pf-slider"
                min={2}
                max={25}
                value={monthlyOrders}
                onChange={(e) => setMonthlyOrders(Number(e.target.value))}
                style={{ '--slider-pct': `${((monthlyOrders - 2) / 23) * 100}%` } as React.CSSProperties}
                aria-label="Orders per month"
              />
              <div className="pro-calc-grid">
                <div className="pro-calc-box"><span>Delivery Fees Saved</span><strong>₹{deliverySaved}</strong></div>
                <div className="pro-calc-box"><span>Extra Coins Value (2×)</span><strong>₹{extraCoinsValue}</strong></div>
                <div className="pro-calc-box"><span>Pro Plan Cost</span><strong>−₹{proMonthlyCost}</strong></div>
                <div className="pro-calc-box highlight"><span>Net Monthly Savings</span><strong>₹{netSaving}</strong></div>
              </div>
            </div>

            {/* 4-Item Pro Perks Strip */}
            <div className="pro-perks-grid">
              {[
                { icon: '🚚', title: 'Free Delivery', desc: 'Above ₹149 everywhere' },
                { icon: '🪙', title: '2× Coins', desc: 'Orders & daily spin' },
                { icon: '🛡️', title: 'AI Allergy Guard', desc: 'Unlimited deep scans' },
                { icon: '🎉', title: 'VIP Weekend Deals', desc: 'Early festival access' },
              ].map((p) => (
                <div key={p.title} className="fp-card pro-perk-card">
                  <span>{p.icon}</span>
                  <strong>{p.title}</strong>
                  <small className="hint">{p.desc}</small>
                </div>
              ))}
            </div>

            {/* Pro FAQs */}
            <div className="fp-card fp-stack-sm">
              <h2>Pro Membership FAQs</h2>
              <div className="fp-faq-list">
                {PRO_FAQS.map((f, idx) => {
                  const open = proFaqOpen === idx;
                  return (
                    <div key={f.q} className="fp-faq-item">
                      <button type="button" aria-expanded={open} onClick={() => setProFaqOpen(open ? null : idx)}>
                        <span>{f.q}</span>
                        <span>{open ? '−' : '+'}</span>
                      </button>
                      {open && <p>{f.a}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ---------- 3. CAREERS ---------- */}
        {slug === 'careers' && (
          <div className="fp-stack">
            <div className="fp-stack-sm">
              <h2 className="fp-section-title">Life at Twiggy Genie</h2>
              <p className="hint">Small autonomous squads, generous food credits, flexible hybrid culture, and real impact across Tier-1 to Tier-3 Indian cities.</p>
              <div className="pro-perks-grid">
                {[
                  { icon: '🍜', title: 'Free Food Credits', desc: 'Monthly Twiggy Genie wallet balance' },
                  { icon: '🏡', title: 'Flexible Hybrid', desc: 'Gurugram, Bengaluru, Lucknow, or remote' },
                  { icon: '🩺', title: 'Health & Wellness', desc: 'Medical cover for you & family' },
                  { icon: '🚀', title: 'High Ownership', desc: 'Ship real AI features to millions of diners' },
                ].map((p) => (
                  <div key={p.title} className="fp-card pro-perk-card">
                    <span>{p.icon}</span>
                    <strong>{p.title}</strong>
                    <small className="hint">{p.desc}</small>
                  </div>
                ))}
              </div>
            </div>

            <div ref={rolesRef} className="fp-stack-sm">
              <div className="cr-roles-head">
                <h2 className="fp-section-title">Open Roles</h2>
                <div className="cr-filter-pills" role="tablist" aria-label="Filter roles by department">
                  {(['All', 'Engineering', 'AI / ML', 'Growth', 'Operations'] as RoleDept[]).map((d) => (
                    <button key={d} type="button" role="tab" aria-selected={deptFilter === d} className={`cr-pill ${deptFilter === d ? 'on' : ''}`} onClick={() => setDeptFilter(d)}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="fp-roles-grid">
                {filteredRoles.map((r) => (
                  <article key={r.id} className="fp-card fp-role">
                    <div className="fp-role-top">
                      <h3>{r.title}</h3>
                      <span className="fp-pill">{r.type}</span>
                    </div>
                    <div className="cr-role-tags">
                      <span>{r.dept}</span>
                      <span>📍 {r.loc}</span>
                      <span>{r.mode}</span>
                    </div>
                    <p className="hint">{r.summary}</p>
                    <button type="button" className="pf-primary" onClick={() => setApplyRole(r.title)}>Apply Now</button>
                  </article>
                ))}
              </div>
            </div>

            <div className="fp-cta-banner">
              <div>
                <h2>Don&apos;t see a role that fits?</h2>
                <p>Send us your profile anyway — we&apos;re always excited to meet passionate builders.</p>
              </div>
              <button type="button" className="pf-primary" onClick={() => setApplyRole('General Application')}>
                Send General Application
              </button>
            </div>
          </div>
        )}

        {/* ---------- 4. MEET THE FOUNDER ---------- */}
        {slug === 'team' && (
          <div className="fp-stack">
            <article className="fp-card fn-spotlight">
              <div className="fn-avatar-col">
                <div className="fn-avatar-ring">
                  <img
                    src={founderPhoto || '/raghav-founder.jpg'}
                    alt="Raghav Agrawal — Founder, Developer & AI Architect"
                    width={166}
                    height={166}
                    className="fn-avatar-img"
                  />
                </div>
                <input
                  ref={founderInputRef}
                  type="file"
                  accept="image/*"
                  className="pf-file-hidden"
                  onChange={(e) => handleFounderPhoto(e.target.files?.[0])}
                />
                <span className="fn-badge">Founder &amp; Builder</span>
                <button type="button" className="link fn-upload-link" onClick={() => founderInputRef.current?.click()}>
                  Change photo
                </button>
              </div>

              <div className="fn-info-col">
                <h2 className="font-display">Raghav Agrawal</h2>
                <span className="fp-role-label">Founder, Developer &amp; AI Architect</span>
                <p className="fn-bio">
                  MCA candidate and full-stack/AI builder designing Twiggy Genie from the ground up — combining MCP tool pipelines, real-time allergen safety checks, live delivery tracking, and local Indian restaurant discovery into one seamless app.
                </p>
                <div className="fn-skills">
                  <span>Full-Stack Web</span>
                  <span>AI Agents &amp; MCP</span>
                  <span>Data Science</span>
                  <span>UI/UX Design</span>
                </div>
                <div className="fn-socials">
                  <a
                    href="https://raghav-1242004.github.io/Raghav-Agrawal/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fn-social-btn primary-link"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M2 12h20" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" /></svg>
                    <span>Portfolio</span>
                  </a>
                  <a
                    href="https://www.linkedin.com/in/raghav-agrawal-8600b1448/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fn-social-btn"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" /></svg>
                    <span>LinkedIn</span>
                  </a>
                  <a
                    href="https://github.com/raghav-1242004"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fn-social-btn"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 .5A12 12 0 0 0 8.2 23.9c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z" /></svg>
                    <span>GitHub</span>
                  </a>
                  <a
                    href="https://www.kaggle.com/raghav9870"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fn-social-btn"
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M18.825 23.859c-.022.092-.117.141-.281.141h-3.139c-.187 0-.351-.082-.492-.248l-5.178-6.589-1.448 1.374v5.111c0 .235-.117.352-.351.352H5.505c-.236 0-.354-.117-.354-.352V.353c0-.233.118-.353.354-.353h2.431c.234 0 .351.12.351.353v14.343l6.203-6.272c.165-.165.33-.246.495-.246h3.239c.144 0 .236.06.285.18.046.149.034.255-.036.315l-6.555 6.344 6.836 8.507c.095.104.117.208.07.358" /></svg>
                    <span>Kaggle</span>
                  </a>
                </div>
              </div>
            </article>

            <div className="fp-stack-sm">
              <h2 className="fp-section-title">What I Built</h2>
              <div className="fp-stats-grid">
                <article className="fp-card fp-value-card">
                  <span className="fp-val-icon">🛡️</span>
                  <h3>AI &amp; Allergy Safety</h3>
                  <p className="hint">Ingredient-level verification &amp; voice-first Hinglish chat.</p>
                </article>
                <article className="fp-card fp-value-card">
                  <span className="fp-val-icon">🗺️</span>
                  <h3>Live Maps &amp; Tracking</h3>
                  <p className="hint">Real-time restaurant discovery &amp; delivery tracking.</p>
                </article>
                <article className="fp-card fp-value-card">
                  <span className="fp-val-icon">🇮🇳</span>
                  <h3>Pan-India Scale</h3>
                  <p className="hint">Architecture built for restaurants, cloud kitchens &amp; tiffin services.</p>
                </article>
              </div>
            </div>

            <div className="fp-cta-banner">
              <div>
                <h2>Want to collaborate, give feedback, or hire me?</h2>
                <p>Let&apos;s build something meaningful together.</p>
              </div>
              <div className="fp-cta-btns">
                <a
                  href="https://www.linkedin.com/in/raghav-agrawal-8600b1448/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pf-primary fp-cta-link"
                >
                  Connect on LinkedIn
                </a>
                <button type="button" className="fp-cta-outline" onClick={onBack}>Explore Restaurants</button>
              </div>
            </div>
          </div>
        )}

        {/* ---------- 5. PARTNER OFFERS ---------- */}
        {slug === 'partner-offers' && (
          <div className="fp-stack">
            <div className="cr-filter-pills" role="tablist" aria-label="Filter offers by category">
              {(['All Offers', 'UPI & Cashback', 'Bank Cards', 'Combos', 'First Order'] as OfferCat[]).map((cat) => (
                <button key={cat} type="button" role="tab" aria-selected={offerFilter === cat} className={`cr-pill ${offerFilter === cat ? 'on' : ''}`} onClick={() => setOfferFilter(cat)}>
                  {cat}
                </button>
              ))}
            </div>

            <div className="fp-roles-grid">
              {filteredOffers.map((d) => {
                const isCopied = copiedCode === d.code;
                return (
                  <article key={d.code} className="fp-card po-ticket">
                    <div className="po-ticket-top">
                      <span className="fp-pill">{d.category}</span>
                      <span className="po-terms" title={d.terms}>Terms apply</span>
                    </div>
                    <h3>{d.title}</h3>
                    <strong className="po-brand">{d.brand}</strong>
                    <p className="hint">{d.desc}</p>
                    <div className="po-ticket-divider" aria-hidden="true" />
                    <div className="po-ticket-foot">
                      <code>{d.code}</code>
                      <div className="po-ticket-actions">
                        <button type="button" className="link po-apply-link" onClick={() => onNavigate('cart')}>Apply in Cart →</button>
                        <button type="button" className={`pf-primary po-copy-btn ${isCopied ? 'copied' : ''}`} onClick={() => copyCode(d.code)}>
                          {isCopied ? '✓ Copied!' : 'Copy Code'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="fp-stats-grid">
              <div className="fp-card pro-perk-card"><span>✅</span><strong>Auto-Checked in Cart</strong><small className="hint">Minimum order verified automatically</small></div>
              <div className="fp-card pro-perk-card"><span>⚡</span><strong>Instant Cashback</strong><small className="hint">Applied directly on bill preview</small></div>
              <div className="fp-card pro-perk-card"><span>🪙</span><strong>Stackable with Coins</strong><small className="hint">Combine with 50 Coins (−₹50 OFF)</small></div>
            </div>
          </div>
        )}

        {/* ---------- HELP & SUPPORT ---------- */}
        {slug === 'help' && (
          <div className="fp-two-col">
            <div className="fp-card fp-stack-sm">
              <h2>Frequently Asked Questions</h2>
              <input
                type="search"
                className="fp-input"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search FAQs (refunds, allergies, coins...)"
                aria-label="Search FAQs"
              />
              <div className="fp-faq-list">
                {filteredFaqs.map((f, idx) => {
                  const open = openFaq === idx;
                  return (
                    <div key={f.q} className="fp-faq-item">
                      <button type="button" aria-expanded={open} onClick={() => setOpenFaq(open ? null : idx)}>
                        <span>{f.q}</span>
                        <span>{open ? '−' : '+'}</span>
                      </button>
                      {open && <p>{f.a}</p>}
                    </div>
                  );
                })}
              </div>
            </div>

            <form className="fp-card fp-form" onSubmit={(e) => handleFormSubmit(e, 'Support ticket submitted! Our team will reply shortly.')}>
              <h2>Contact Support</h2>
              <label>Your Name<input className="fp-input" required placeholder="Priya Sharma" /></label>
              <label>Email<input className="fp-input" type="email" required placeholder="you@example.com" /></label>
              <label>Order ID (optional)<input className="fp-input" placeholder="#123" /></label>
              <label>How can we help?<textarea className="fp-input" rows={4} required placeholder="Describe your question or issue..." /></label>
              <button type="submit" className="pf-primary">Send Message</button>
            </form>
          </div>
        )}

        {/* ---------- PARTNER WITH US ---------- */}
        {slug === 'partner' && (
          <div className="fp-stack">
            <div className="fp-stats-grid">
              <article className="fp-card fp-value-card">
                <span className="fp-val-icon">🛡️</span>
                <h3>Allergy-Aware Diners</h3>
                <p className="hint">Reach customers looking specifically for verified diet &amp; allergen safety.</p>
              </article>
              <article className="fp-card fp-value-card">
                <span className="fp-val-icon">🍱</span>
                <h3>All Kitchen Types</h3>
                <p className="hint">Restaurants, cloud kitchens, bakeries, cafes &amp; home tiffin services welcome.</p>
              </article>
              <article className="fp-card fp-value-card">
                <span className="fp-val-icon">⚡</span>
                <h3>Fast CRM Approval</h3>
                <p className="hint">Approved shops go live immediately on the Restaurants list &amp; interactive Map.</p>
              </article>
            </div>
            <div className="fp-card fp-stack-sm pt-form-card">
              <div>
                <h2>Register Your Kitchen or Shop</h2>
                <p className="hint">Fill out the details below. Your application enters our Admin CRM review queue with status <strong>PENDING</strong>.</p>
              </div>
              <PartnerOnboardingForm onSubmitted={(app) => notify(`Submitted ${app.id} for review!`)} />
            </div>
          </div>
        )}

        {/* ---------- RIDE WITH US ---------- */}
        {slug === 'ride' && (
          <div className="fp-two-col">
            <div className="fp-card fp-stack-sm">
              <h2>Rider Benefits</h2>
              <ul className="fp-checklist">
                <li>✓ Flexible shifts — ride whenever you choose</li>
                <li>✓ Fast weekly payouts directly to your bank/UPI</li>
                <li>✓ Accident &amp; medical insurance coverage</li>
                <li>✓ Peak-hour bonuses &amp; smart route guidance</li>
              </ul>
            </div>
            <form className="fp-card fp-form" onSubmit={(e) => handleFormSubmit(e, 'Rider signup received! We will verify your details soon.')}>
              <h2>Join as Rider</h2>
              <label>Full Name<input className="fp-input" required placeholder="Ramesh Kumar" /></label>
              <label>Phone Number<input className="fp-input" required placeholder="+91 98XXXXXXXX" /></label>
              <label>City<input className="fp-input" required placeholder="Gurugram" /></label>
              <label>Vehicle Type<select className="fp-input"><option>Scooter / Bike</option><option>EV Bike</option><option>Bicycle</option></select></label>
              <button type="submit" className="pf-primary">Join Fleet</button>
            </form>
          </div>
        )}

        {/* ---------- LEGAL PAGES (Two-Column Sticky TOC) ---------- */}
        {(slug === 'terms' || slug === 'cookies' || slug === 'privacy') && (
          <div className="lg-doc-layout">
            <aside className="lg-toc" aria-label="On this page">
              <strong>On this page</strong>
              <nav>
                {LEGAL_CONTENT[slug].sections.map((s, idx) => (
                  <button
                    key={s.h}
                    type="button"
                    className={activeLegalIdx === idx ? 'on' : ''}
                    onClick={() => jumpToSection(idx)}
                  >
                    {s.h}
                  </button>
                ))}
              </nav>
            </aside>

            <article className="fp-card fp-legal lg-doc-card">
              {slug === 'terms' && (
                <div className="lg-callout">
                  <strong>Quick Summary</strong>
                  <ul>
                    <li>Every order requires explicit confirmation before placement; orders above ₹2,000 require a second confirmation.</li>
                    <li>Allergy &amp; diet checks run server-side and fail closed when partner allergen metadata is missing.</li>
                    <li>Daily Spin coins expire 4 days after earning; cancellations work while status is Placed or Accepted.</li>
                  </ul>
                </div>
              )}

              {slug === 'cookies' && (
                <div className="lg-glance-box">
                  <div className="lg-glance-pills">
                    <span>Session Token — Required</span>
                    <span>Theme &amp; Favorites — Local Only</span>
                    <span>Ad Trackers — None</span>
                  </div>
                  <button type="button" className="ord-outline-btn lg-clear-btn" onClick={clearLocalPrefs}>
                    Clear Local Preferences
                  </button>
                </div>
              )}

              {slug === 'privacy' && (
                <div className="lg-glance-pills">
                  <span>No Background Tracking</span>
                  <span>Allergy Data Protected</span>
                  <span>Full User Control</span>
                </div>
              )}

              <div className="lg-doc-sections">
                {LEGAL_CONTENT[slug].sections.map((s, idx) => (
                  <section key={s.h} id={`legal-sec-${slug}-${idx}`} className="lg-doc-sec">
                    <h2>{s.h}</h2>
                    <p>{s.p}</p>
                    {slug === 'privacy' && idx === 3 && (
                      <button type="button" className="pf-primary lg-profile-cta" onClick={() => onNavigate('profile')}>
                        Open Profile Settings →
                      </button>
                    )}
                  </section>
                ))}
              </div>

              <footer className="lg-doc-foot">
                <div>
                  <strong>Have questions about these terms?</strong>
                  <div className="lg-doc-links">
                    {slug !== 'terms' && <button type="button" className="link" onClick={() => onOpenPage('terms')}>Terms &amp; Conditions</button>}
                    {slug !== 'cookies' && <button type="button" className="link" onClick={() => onOpenPage('cookies')}>Cookie Policy</button>}
                    {slug !== 'privacy' && <button type="button" className="link" onClick={() => onOpenPage('privacy')}>Privacy Policy</button>}
                  </div>
                </div>
                <button type="button" className="pf-primary" onClick={() => onOpenPage('help')}>
                  Visit Help &amp; Support →
                </button>
              </footer>
            </article>
          </div>
        )}

        {/* ---------- EXPLORE WITH GENIE ---------- */}
        {slug === 'explore' && (
          <div className="fp-roles-grid">
            {[
              { title: 'Late Night Cravings', desc: 'Fast comfort bites arriving quickly with zero hassle.', image: '/dishes/pizza.jpg', prompt: 'Show me tasty late night snacks under ₹300 arriving fast' },
              { title: 'High-Protein Picks', desc: 'Paneer, dal bowls, and hearty protein-packed combos.', image: '/dishes/paneer-curry.jpg', prompt: 'Suggest high-protein vegetarian dishes under ₹350' },
              { title: 'Pure Veg Thalis', desc: 'Wholesome homestyle thalis from trusted local kitchens.', image: '/dishes/thali.jpg', prompt: 'Find a complete vegetarian thali under ₹250' },
              { title: 'Safe Nut-Free Eats', desc: 'Allergen-checked dishes verified against your profile.', image: '/dishes/biryani.jpg', prompt: 'Recommend safe nut-free dishes under ₹300' },
            ].map((col) => (
              <article key={col.title} className="fp-card fp-story-card">
                <img src={col.image} alt={col.title} />
                <div className="fp-story-body">
                  <h3>{col.title}</h3>
                  <p className="hint">{col.desc}</p>
                  <button type="button" className="pf-primary" onClick={() => onLaunchPrompt(col.prompt)}>Ask Genie →</button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* ---------- FOOD STORIES ---------- */}
        {slug === 'stories' && (
          <div className="fp-roles-grid">
            {STORIES.map((s) => (
              <article key={s.id} className="fp-card fp-story-card">
                <img src={s.image} alt={s.title} />
                <div className="fp-story-body">
                  <span className="fp-pill">{s.tag} · {s.readTime}</span>
                  <h3>{s.title}</h3>
                  <p className="hint">{s.excerpt}</p>
                  <button type="button" className="ord-outline-btn" onClick={() => setActiveStory(s)}>Read Story →</button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* ---------- OFFERS & DEALS ---------- */}
        {slug === 'offers' && (
          <div className="wk-list">
            {WEEKLY_OFFERS.map((offer) => {
              const isToday = offer.dayIndex === today.dayIndex;
              return (
                <article key={offer.code} className={`wk-card ${isToday ? 'today' : ''}`}>
                  <div className="wk-card-main">
                    <div className="wk-card-top">
                      <strong>{offer.dayName} · {offer.title}</strong>
                      {isToday && <span className="wk-today-pill">TODAY</span>}
                    </div>
                    <p>{offer.description}</p>
                  </div>
                  <button type="button" className="wk-code-btn" onClick={() => copyCode(offer.code)}>
                    <span>{copiedCode === offer.code ? '✓ Copied' : offer.code}</span>
                    <small>{copiedCode === offer.code ? 'Done' : 'Copy'}</small>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Career Apply Modal */}
      {applyRole && (
        <div className="sp-overlay" role="presentation" onClick={() => setApplyRole(null)}>
          <form
            className="wk-modal fp-form"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => { e.preventDefault(); setApplyRole(null); notify(`Application submitted for ${applyRole}!`); }}
          >
            <header className="sp-head">
              <div><h2>Apply for Role</h2><p className="hint">{applyRole}</p></div>
              <button type="button" className="ord-drawer-close" onClick={() => setApplyRole(null)} aria-label="Close">&times;</button>
            </header>
            <label>Full Name<input className="fp-input" required placeholder="Your full name" /></label>
            <label>Email<input className="fp-input" type="email" required placeholder="you@example.com" /></label>
            <label>LinkedIn / Portfolio URL<input className="fp-input" placeholder="https://linkedin.com/in/..." /></label>
            <label>Resume Link<input className="fp-input" placeholder="https://drive.google.com/..." /></label>
            <label>Short Note<textarea className="fp-input" rows={3} placeholder="Why are you excited about Twiggy Genie?" /></label>
            <button type="submit" className="pf-primary">Submit Application</button>
          </form>
        </div>
      )}

      {/* Story Reader Modal */}
      {activeStory && (
        <div className="sp-overlay" role="presentation" onClick={() => setActiveStory(null)}>
          <article className="wk-modal fp-reader" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <img src={activeStory.image} alt={activeStory.title} className="fp-reader-img" />
            <div className="sp-head">
              <div>
                <span className="fp-pill">{activeStory.tag} · {activeStory.readTime}</span>
                <h2 style={{ marginTop: '0.4rem' }}>{activeStory.title}</h2>
              </div>
              <button type="button" className="ord-drawer-close" onClick={() => setActiveStory(null)} aria-label="Close">&times;</button>
            </div>
            <p className="fp-reader-body">{activeStory.body}</p>
            <button type="button" className="pf-primary" onClick={() => { setActiveStory(null); onBack(); }}>
              Explore Matching Dishes
            </button>
          </article>
        </div>
      )}

      <Footer onSelectCity={onSelectCity} onNavigate={onNavigate} onOpenPage={onOpenPage} />
    </section>
  );
}
