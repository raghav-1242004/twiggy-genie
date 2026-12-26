import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, type Restaurant } from '../api';

export interface CommandItem {
  id: string;
  group: 'Actions' | 'Quick Prompts' | 'Restaurants';
  title: string;
  subtitle?: string;
  badge?: string;
  action: () => void;
}

export default function CommandPalette({
  open,
  onClose,
  onNavigate,
  onOpenRestaurant,
  onToggleTheme,
  theme,
  onQuickPrompt,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: 'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart') => void;
  onOpenRestaurant: (r: Restaurant) => void;
  onToggleTheme: () => void;
  theme: 'light' | 'dark';
  onQuickPrompt: (prompt: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    setTimeout(() => inputRef.current?.focus(), 20);
    if (restaurants.length === 0) {
      api.restaurants().then(setRestaurants).catch(() => {});
    }
  }, [open, restaurants.length]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const actions: CommandItem[] = [
      { id: 'nav-chat', group: 'Actions', title: 'Go to Chat (Twiggy Genie)', subtitle: 'Ask Genie for dishes & safety checks', badge: 'Tab', action: () => { onNavigate('chat'); onClose(); } },
      { id: 'nav-restaurants', group: 'Actions', title: 'Go to Restaurants', subtitle: `Browse ${restaurants.length || '280+'} restaurants & cloud kitchens`, badge: 'Tab', action: () => { onNavigate('restaurants'); onClose(); } },
      { id: 'nav-map', group: 'Actions', title: 'Go to Map View', subtitle: 'Explore restaurants across 18 cities', badge: 'Tab', action: () => { onNavigate('map'); onClose(); } },
      { id: 'nav-orders', group: 'Actions', title: 'Go to My Orders', subtitle: 'Track live orders & reorder', badge: 'Tab', action: () => { onNavigate('orders'); onClose(); } },
      { id: 'nav-cart', group: 'Actions', title: 'Go to Cart / Checkout', subtitle: 'Review items & apply promo codes', badge: 'Tab', action: () => { onNavigate('cart'); onClose(); } },
      { id: 'nav-profile', group: 'Actions', title: 'Go to Profile & Preferences', subtitle: 'Edit diet, allergens, budget & address', badge: 'Tab', action: () => { onNavigate('profile'); onClose(); } },
      { id: 'act-theme', group: 'Actions', title: `Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`, subtitle: 'Toggle app appearance', badge: 'Theme', action: () => { onToggleTheme(); onClose(); } },
    ];

    const prompts: CommandItem[] = [
      { id: 'p-spicy', group: 'Quick Prompts', title: 'Spicy veg under ₹300 in 30 min', subtitle: 'Ask Genie automatically', badge: 'AI', action: () => { onQuickPrompt("Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian"); onClose(); } },
      { id: 'p-light', group: 'Quick Prompts', title: 'Kuch halka aur sasta dikhao, 25 min', subtitle: 'Ask Genie in Hinglish', badge: 'AI', action: () => { onQuickPrompt('Kuch halka aur sasta dikhao, 25 minute ke andar'); onClose(); } },
      { id: 'p-cart', group: 'Quick Prompts', title: 'What is in my cart right now?', subtitle: 'Ask Genie to summarize cart', badge: 'AI', action: () => { onQuickPrompt('What is in my cart right now?'); onClose(); } },
    ];

    const restMatches = restaurants
      .filter((r) => !q || `${r.name} ${r.city} ${r.cuisines.join(' ')} ${r.category ?? ''}`.toLowerCase().includes(q))
      .slice(0, q ? 12 : 6)
      .map<CommandItem>((r) => ({
        id: `rest-${r.id}`,
        group: 'Restaurants',
        title: r.name,
        subtitle: `${r.city} · ${r.cuisines.join(', ')} · ${r.rating.toFixed(1)}★`,
        badge: `${r.delivery_min}m`,
        action: () => { onOpenRestaurant(r); onClose(); },
      }));

    const filteredActions = q ? actions.filter((a) => `${a.title} ${a.subtitle}`.toLowerCase().includes(q)) : actions;
    const filteredPrompts = q ? prompts.filter((p) => `${p.title} ${p.subtitle}`.toLowerCase().includes(q)) : prompts;
    return [...filteredActions, ...filteredPrompts, ...restMatches];
  }, [query, restaurants, theme, onNavigate, onOpenRestaurant, onToggleTheme, onQuickPrompt, onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIndex((i) => Math.min(i + 1, Math.max(0, items.length - 1))); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIndex((i) => Math.max(i - 1, 0)); }
      else if (e.key === 'Enter' && items[activeIndex]) { e.preventDefault(); items[activeIndex].action(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, activeIndex, onClose]);

  const groups: CommandItem['group'][] = ['Actions', 'Quick Prompts', 'Restaurants'];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="cmd-overlay"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
        >
          <motion.div
            className="cmd-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Quick search and commands"
            initial={{ opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
        <div className="cmd-input-row">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 280 restaurants, jump to a page, or ask Genie..."
            aria-label="Search commands and restaurants"
          />
          <kbd className="cmd-kbd">ESC</kbd>
        </div>

        <div className="cmd-results" role="listbox">
          {items.length === 0 ? (
            <p className="cmd-empty hint">No matches found for &ldquo;{query}&rdquo;.</p>
          ) : (
            groups.map((g) => {
              const groupItems = items.filter((item) => item.group === g);
              if (!groupItems.length) return null;
              return (
                <div key={g} className="cmd-group">
                  <div className="cmd-group-title">{g}</div>
                  {groupItems.map((item) => {
                    const idx = items.indexOf(item);
                    return (
                      <button
                        type="button"
                        key={item.id}
                        role="option"
                        aria-selected={idx === activeIndex}
                        className={`cmd-item ${idx === activeIndex ? 'active' : ''}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.action}
                      >
                        <div className="cmd-item-text">
                          <strong>{item.title}</strong>
                          {item.subtitle && <small>{item.subtitle}</small>}
                        </div>
                        {item.badge && <span className="cmd-badge">{item.badge}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <footer className="cmd-foot">
          <span><kbd>↑↓</kbd> Navigate</span>
          <span><kbd>↵</kbd> Select</span>
          <span><kbd>Esc</kbd> Close</span>
        </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
