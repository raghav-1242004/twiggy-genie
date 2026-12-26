import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getTodayOffer, WEEKLY_OFFERS } from '../dailyOffers';

export interface FoodCategory {
  label: string;
  query: string;
  image: string;
}

export const FOOD_CATEGORIES: FoodCategory[] = [
  { label: 'Rolls', query: 'fast food', image: '/dishes/cat-rolls.jpg' },
  { label: 'Cakes', query: 'bakery', image: '/dishes/cat-cakes.jpg' },
  { label: 'Biryani', query: 'biryani', image: '/dishes/biryani.jpg' },
  { label: 'Momos', query: 'momos', image: '/dishes/momos-noodles.jpg' },
  { label: 'Chinese', query: 'indo-chinese', image: '/dishes/cat-chinese.jpg' },
  { label: 'Desserts', query: 'sweets', image: '/dishes/cat-desserts.jpg' },
  { label: 'Ice Cream', query: 'cafe', image: '/dishes/cat-icecream.jpg' },
  { label: 'Gulab Jamun', query: 'sweets', image: '/dishes/desserts.jpg' },
  { label: 'Lassi & Drinks', query: 'cafe', image: '/dishes/cat-lassi.jpg' },
  { label: 'Samosa', query: 'street food', image: '/dishes/cat-samosa.jpg' },
  { label: 'Paneer', query: 'north indian', image: '/dishes/paneer-curry.jpg' },
  { label: 'Pizza', query: 'pizza', image: '/dishes/pizza.jpg' },
];

export default function FoodCarousel({
  activeCategory,
  onSelectCategory,
  onClearCategory,
  onNotify,
}: {
  activeCategory?: string;
  onSelectCategory: (cat: FoodCategory) => void;
  onClearCategory?: () => void;
  onNotify: (msg: string) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  // Subtle arrow nudge shifts the marquee rows momentarily for manual peek
  const [paused, setPaused] = useState(false);
  const [nudge, setNudge] = useState(0);
  const today = getTodayOffer();

  useEffect(() => {
    if (!weeklyOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setWeeklyOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [weeklyOpen]);

  function scrollBy(dir: -1 | 1) {
    setNudge((n) => Math.max(-360, Math.min(360, n + dir * 160)));
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
    } catch { /* fallback still shows toast */ }
    setCopied(true);
    onNotify(`Promo code "${code}" copied! Apply it in your Cart.`);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="fc-wrap">
      {/* ---------- 1. Today's Special Deal Banner ---------- */}
      <motion.section
        className="deal-banner"
        aria-label="Today's special discount"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="deal-left">
          <div className="deal-badges">
            <span className="deal-day-badge">✨ {today.dayName}&apos;s Deal</span>
            <span className="deal-pct-badge">{today.badge}</span>
          </div>
          <h2>{today.title}</h2>
          <p>{today.description}</p>
        </div>
        <div className="deal-right">
          <div className="deal-code-box">
            <span className="deal-code-label">USE CODE</span>
            <strong>{today.code}</strong>
            <motion.button
              type="button"
              className="deal-copy-btn"
              whileTap={{ scale: 0.96 }}
              onClick={() => copyCode(today.code)}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={copied ? 'copied' : 'copy'}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  style={{ display: 'inline-block' }}
                >
                  {copied ? '✓ Copied!' : 'Copy Code'}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
          <motion.button
            type="button"
            className="deal-weekly-btn"
            whileTap={{ scale: 0.96 }}
            onClick={() => setWeeklyOpen(true)}
          >
            View Weekly Offers →
          </motion.button>
        </div>
      </motion.section>

      {/* ---------- 2. 'Order our best food options' Horizontal Carousel ---------- */}
      <section
        className="fc-section"
        aria-label="Order our best food options"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className="fc-head">
          <div className="fc-title-row">
            <h2>Order our best food options</h2>
            {activeCategory && (
              <button type="button" className="fc-clear-chip" onClick={() => onClearCategory?.()}>
                <span>{activeCategory}</span>
                <span aria-hidden="true">&times;</span>
                <small>Clear category</small>
              </button>
            )}
          </div>
          <div className="fc-arrows">
            <motion.button type="button" whileTap={{ scale: 0.92 }} className="fc-arrow" onClick={() => scrollBy(-1)} aria-label="Scroll categories left">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </motion.button>
            <motion.button type="button" whileTap={{ scale: 0.92 }} className="fc-arrow" onClick={() => scrollBy(1)} aria-label="Scroll categories right">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </motion.button>
          </div>
        </div>

        <div
          className={`fc-marquee-wrap ${paused ? 'is-paused' : ''}`}
          ref={trackRef}
          style={{ ['--fc-nudge' as any]: `${nudge}px` }}
        >
          {/* Top Row: Left → Right */}
          <div className="fc-marquee-viewport">
            <div className="fc-marquee-track ltr">
              {[...FOOD_CATEGORIES.slice(0, 6), ...FOOD_CATEGORIES.slice(0, 6)].map((cat, idx) => {
                const isActive = activeCategory === cat.label;
                return (
                  <button
                    key={`top-${cat.label}-${idx}`}
                    type="button"
                    className={`fc-item ${isActive ? 'on' : ''}`}
                    onClick={() => onSelectCategory(cat)}
                    title={`Filter by ${cat.label}`}
                  >
                    <span className="fc-img-wrap">
                      <img src={cat.image} alt={cat.label} loading="lazy" />
                    </span>
                    <span className="fc-label">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Row: Right → Left */}
          <div className="fc-marquee-viewport">
            <div className="fc-marquee-track rtl">
              {[...FOOD_CATEGORIES.slice(6, 12), ...FOOD_CATEGORIES.slice(6, 12)].map((cat, idx) => {
                const isActive = activeCategory === cat.label;
                return (
                  <button
                    key={`bot-${cat.label}-${idx}`}
                    type="button"
                    className={`fc-item ${isActive ? 'on' : ''}`}
                    onClick={() => onSelectCategory(cat)}
                    title={`Filter by ${cat.label}`}
                  >
                    <span className="fc-img-wrap">
                      <img src={cat.image} alt={cat.label} loading="lazy" />
                    </span>
                    <span className="fc-label">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Weekly Offers Modal ---------- */}
      <AnimatePresence>
        {weeklyOpen && (
          <motion.div
            className="sp-overlay"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setWeeklyOpen(false)}
          >
            <motion.div
              className="wk-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Weekly Day-Wise Offers"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <header className="sp-head">
                <div>
                  <h2>Weekly Offers Calendar</h2>
                  <p className="hint">A fresh discount unlocks automatically every day of the week.</p>
                </div>
                <button type="button" className="ord-drawer-close" onClick={() => setWeeklyOpen(false)} aria-label="Close weekly offers">&times;</button>
              </header>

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
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        className="wk-code-btn"
                        onClick={() => copyCode(offer.code)}
                        title={`Copy ${offer.code}`}
                      >
                        <span>{offer.code}</span>
                        <small>Copy</small>
                      </motion.button>
                    </article>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
