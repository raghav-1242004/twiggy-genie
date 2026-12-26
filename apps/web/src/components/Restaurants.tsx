import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { api, type Cart, type MenuItem, type Restaurant } from '../api';
import { assignUniqueCovers, FALLBACK_FOOD_IMAGE, getDishImage, getFallbackCover, getRestaurantCover } from '../dishImages';
import { ALL_STATE_NAMES, getStateForCity, INDIA_STATES_DISTRICTS } from '../indiaLocations';
import { approvedPartnersAsRestaurants, getPartnerMenuItems, PARTNERS_EVENT } from '../partnerStore';
import VoiceButton from './VoiceButton';
import FoodCarousel, { type FoodCategory } from './FoodCarousel';
import Footer from './Footer';
import type { FooterSlug } from './FooterPage';

export default function Restaurants({
  cart = null,
  initialRestaurant = null,
  onClearInitial,
  initialCity = null,
  onClearInitialCity,
  onViewOnMap,
  onCartChange,
  userEmail,
  userDiet = 'nonveg',
  userAllergens = [],
  onNavigate,
  onOpenPage,
}: {
  cart?: Cart | null;
  initialRestaurant?: Restaurant | null;
  onClearInitial?: () => void;
  initialCity?: string | null;
  onClearInitialCity?: () => void;
  onViewOnMap?: (restaurant: Restaurant) => void;
  onCartChange: () => void;
  userEmail?: string;
  userDiet?: string;
  userAllergens?: string[];
  onNavigate?: (tab: 'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart') => void;
  onOpenPage?: (slug: FooterSlug) => void;
}) {
  const favKey = `twiggy_favs_${userEmail || 'default'}`;
  const [favorites, setFavorites] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem(`twiggy_favs_${userEmail || 'default'}`) ?? '[]'); } catch { return []; }
  });
  const [favOnly, setFavOnly] = useState(false);

  useEffect(() => {
    try { setFavorites(JSON.parse(localStorage.getItem(favKey) ?? '[]')); } catch { setFavorites([]); }
  }, [favKey]);

  function toggleFavorite(id: number) {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem(favKey, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selected, setSelected] = useState<Restaurant | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuLoading, setMenuLoading] = useState(false);
  const [error, setError] = useState('');
  const [cartError, setCartError] = useState('');
  const [voiceError, setVoiceError] = useState('');

  // Restaurant search & filter state
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [cuisineFilter, setCuisineFilter] = useState('ALL');
  const [minRating, setMinRating] = useState('0');
  const [maxEta, setMaxEta] = useState('0');
  const [openOnly, setOpenOnly] = useState(false);
  const [safeOnly, setSafeOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'rating' | 'eta' | 'name'>('rating');
  const [visibleCount, setVisibleCount] = useState(48);

  useEffect(() => {
    setVisibleCount(48);
  }, [query, stateFilter, cityFilter, categoryFilter, cuisineFilter, minRating, maxEta, openOnly, safeOnly, favOnly, sortBy]);

  // Menu search & filter state
  const [menuQuery, setMenuQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [jainOnly, setJainOnly] = useState(false);
  const [bestsellerOnly, setBestsellerOnly] = useState(false);
  const [menuSafeOnly, setMenuSafeOnly] = useState(false);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState('0');
  const [menuSort, setMenuSort] = useState<'default' | 'price_asc' | 'price_desc' | 'eta'>('default');

  useEffect(() => {
    let base: Restaurant[] = [];
    const mergeAndSet = () => {
      const livePartners = approvedPartnersAsRestaurants();
      const ids = new Set(livePartners.map((p) => p.id));
      setRestaurants([...livePartners, ...base.filter((r) => !ids.has(r.id))]);
    };
    setLoading(true);
    api.restaurants()
      .then((rows) => {
        base = rows;
        mergeAndSet();
      })
      .catch((e) => setError(e.message ?? 'Could not load restaurants'))
      .finally(() => setLoading(false));
    window.addEventListener(PARTNERS_EVENT, mergeAndSet);
    return () => window.removeEventListener(PARTNERS_EVENT, mergeAndSet);
  }, []);

  async function openRestaurant(restaurant: Restaurant) {
    setSelected(restaurant);
    setMenuQuery('');
    setVegOnly(false);
    setMaxPrice('0');
    setMenuSort('default');
    setVoiceError('');
    setMenuLoading(true);
    setError('');
    try {
      const partnerMenu = getPartnerMenuItems(restaurant.id);
      if (partnerMenu) {
        setItems(partnerMenu);
      } else {
        const result = await api.menu(restaurant.name);
        setItems(result.items);
      }
    } catch (e: any) {
      setError(e.message ?? 'Could not load the menu');
      setItems([]);
    } finally {
      setMenuLoading(false);
    }
  }

  useEffect(() => {
    if (initialRestaurant) {
      openRestaurant(initialRestaurant);
      onClearInitial?.();
    }
  }, [initialRestaurant, onClearInitial]);

  useEffect(() => {
    if (initialCity) {
      setSelected(null);
      setStateFilter(getStateForCity(initialCity));
      setCityFilter(initialCity);
      setQuery('');
      setActiveCategory('');
      onClearInitialCity?.();
    }
  }, [initialCity, onClearInitialCity]);

  function cartQtyFor(itemId: number): number {
    return cart?.items.find((i) => i.item_id === itemId)?.qty ?? 0;
  }

  function dishBlockReason(item: MenuItem): string | null {
    const isVegDiet = userDiet === 'veg' || userDiet === 'jain';
    if (isVegDiet && !item.is_veg) return 'Blocked: Non-Veg item (your diet is Veg)';
    if (item.allergens && item.allergens.length > 0 && userAllergens.length > 0) {
      const hit = item.allergens.find((a) => userAllergens.some((u) => a.toLowerCase().includes(u.toLowerCase())));
      if (hit) return `Blocked: Contains ${hit.replace('_', ' ')}`;
    }
    return null;
  }

  function costForTwo(r: Restaurant): number {
    return 250 + ((r.id * 50) % 350);
  }

  async function addItem(itemId: number) {
    setCartError('');
    setBusyItemId(itemId);
    try {
      await api.addCartItem(itemId, 1);
      onCartChange();
    } catch (e: any) {
      setCartError(e.message ?? 'Could not add item');
    } finally {
      setBusyItemId(null);
    }
  }

  async function decItem(itemId: number) {
    setCartError('');
    setBusyItemId(itemId);
    try {
      await api.removeItem(itemId, 1);
      onCartChange();
    } catch (e: any) {
      setCartError(e.message ?? 'Could not update item');
    } finally {
      setBusyItemId(null);
    }
  }

  const cityCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of restaurants) map[r.city] = (map[r.city] ?? 0) + 1;
    return map;
  }, [restaurants]);
  const cities = useMemo(() => Object.keys(cityCounts).sort(), [cityCounts]);
  const stateGroups = useMemo(() => {
    const groups: Record<string, string[]> = {};
    for (const c of cities) {
      const st = getStateForCity(c);
      if (!groups[st]) groups[st] = [];
      groups[st].push(c);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [cities]);
  const states = ALL_STATE_NAMES;
  const availableCities = useMemo(() => {
    if (stateFilter === 'ALL') return cities;
    return [...(INDIA_STATES_DISTRICTS[stateFilter] ?? [])].sort();
  }, [stateFilter, cities]);
  const categories = useMemo(() => Array.from(new Set(restaurants.map((r) => r.category ?? 'Restaurant'))).sort(), [restaurants]);
  const cuisines = useMemo(() => Array.from(new Set(restaurants.flatMap((r) => r.cuisines))).sort(), [restaurants]);

  function handleStateChange(nextState: string) {
    setStateFilter(nextState);
    setCityFilter('ALL');
  }

  const filteredRestaurants = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minR = Number(minRating);
    const maxE = Number(maxEta);

    const list = restaurants.filter((r) => {
      const rState = getStateForCity(r.city);
      if (stateFilter !== 'ALL' && rState !== stateFilter) return false;
      if (cityFilter !== 'ALL' && r.city !== cityFilter) return false;
      if (categoryFilter !== 'ALL' && (r.category ?? 'Restaurant') !== categoryFilter) return false;
      if (cuisineFilter !== 'ALL' && !r.cuisines.includes(cuisineFilter)) return false;
      if (minR > 0 && r.rating < minR) return false;
      if (maxE > 0 && r.delivery_min > maxE) return false;
      if (openOnly && !r.is_open) return false;
      if (favOnly && !favorites.includes(r.id)) return false;
      if (safeOnly && userAllergens.length > 0) {
        const hay = `${r.name} ${r.cuisines.join(' ')}`.toLowerCase();
        if (userAllergens.some((a) => (a === 'peanut' || a === 'tree_nut') && hay.includes('nut'))) return false;
        if (userAllergens.includes('dairy') && (hay.includes('paneer') || hay.includes('dairy') || hay.includes('cheese'))) return false;
      }
      if (q && !`${r.name} ${r.city} ${rState} ${r.cuisines.join(' ')} ${r.category ?? ''} ${r.address ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'eta') return a.delivery_min - b.delivery_min;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.rating - a.rating;
    });
  }, [restaurants, query, stateFilter, cityFilter, categoryFilter, cuisineFilter, minRating, maxEta, openOnly, safeOnly, userAllergens, favOnly, favorites, sortBy]);

  const filteredItems = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    const cap = Number(maxPrice);
    const list = items.filter((item, idx) => {
      if (vegOnly && !item.is_veg) return false;
      if (jainOnly && !(item.is_veg && !(item.description || '').toLowerCase().includes('onion') && !(item.description || '').toLowerCase().includes('garlic'))) return false;
      if (bestsellerOnly && idx % 3 !== 0) return false;
      if (menuSafeOnly && dishBlockReason(item)) return false;
      if (cap > 0 && item.price_rupees > cap) return false;
      if (q && !`${item.name} ${item.description}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (menuSort === 'price_asc') return [...list].sort((a, b) => a.price_rupees - b.price_rupees);
    if (menuSort === 'price_desc') return [...list].sort((a, b) => b.price_rupees - a.price_rupees);
    if (menuSort === 'eta') return [...list].sort((a, b) => a.eta_min - b.eta_min);
    return list;
  }, [items, menuQuery, vegOnly, jainOnly, bestsellerOnly, menuSafeOnly, maxPrice, menuSort, userDiet, userAllergens]);

  const similarRestaurants = useMemo(() => {
    if (!selected) return [];
    return restaurants
      .filter((r) => r.id !== selected.id && (r.city === selected.city || r.cuisines.some((c) => selected.cuisines.includes(c))))
      .sort((a, b) => (a.city === selected.city ? -1 : 1) - (b.city === selected.city ? -1 : 1) || b.rating - a.rating)
      .slice(0, 8);
  }, [restaurants, selected]);

  const visibleRestaurants = useMemo(
    () => filteredRestaurants.slice(0, visibleCount),
    [filteredRestaurants, visibleCount],
  );
  const coverMap = useMemo(
    () => assignUniqueCovers(visibleRestaurants),
    [visibleRestaurants],
  );

  const hasRestaurantFilters = !!(query || stateFilter !== 'ALL' || cityFilter !== 'ALL' || categoryFilter !== 'ALL' || cuisineFilter !== 'ALL' || minRating !== '0' || maxEta !== '0' || openOnly || safeOnly || favOnly || sortBy !== 'rating');
  const hasMenuFilters = !!(menuQuery || vegOnly || jainOnly || bestsellerOnly || menuSafeOnly || maxPrice !== '0' || menuSort !== 'default');

  function resetRestaurantFilters() {
    setQuery('');
    setActiveCategory('');
    setStateFilter('ALL');
    setCityFilter('ALL');
    setCategoryFilter('ALL');
    setCuisineFilter('ALL');
    setMinRating('0');
    setMaxEta('0');
    setOpenOnly(false);
    setSafeOnly(false);
    setFavOnly(false);
    setSortBy('rating');
    setVoiceError('');
  }

  function notify(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? '' : cur)), 3000);
  }

  function handleSelectCategory(cat: FoodCategory) {
    if (activeCategory === cat.label) {
      setActiveCategory('');
      setQuery('');
      return;
    }
    setActiveCategory(cat.label);
    setCuisineFilter('ALL');
    setQuery(cat.query);
  }

  function handleFooterCity(city: string) {
    setSelected(null);
    setStateFilter(getStateForCity(city));
    setCityFilter(city);
    setQuery('');
    setActiveCategory('');
  }

  function surpriseMe() {
    const pool = filteredRestaurants.length > 0 ? filteredRestaurants : restaurants;
    const topPool = pool.filter((r) => r.is_open && r.rating >= 4.4);
    const source = topPool.length > 0 ? topPool : pool;
    if (!source.length) return;
    const pick = source[Math.floor(Math.random() * source.length)];
    openRestaurant(pick);
  }

  function resetMenuFilters() {
    setMenuQuery('');
    setVegOnly(false);
    setJainOnly(false);
    setBestsellerOnly(false);
    setMenuSafeOnly(false);
    setMaxPrice('0');
    setMenuSort('default');
    setVoiceError('');
  }

  if (loading) {
    return (
      <section className="contentpane rest-page-wrap">
        <div className="rest-page-inner">
          <div className="restaurant-grid" aria-label="Loading restaurants">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rest-skel-card" aria-hidden="true">
                <div className="rest-skel-img shimmer" />
                <div className="rest-skel-line w-70 shimmer" />
                <div className="rest-skel-line w-50 shimmer" />
                <div className="rest-skel-line w-40 shimmer" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (error && !selected) return <section className="contentpane"><p className="error" role="alert">{error}</p></section>;

  return (
    <section className="contentpane rest-page-wrap">
      {toastMsg && (
        <div className="pf-toast success" role="status" aria-live="polite">
          <span className="pf-toast-icon">✓</span>
          <span>{toastMsg}</span>
          <button type="button" className="pf-toast-close" onClick={() => setToastMsg('')} aria-label="Dismiss">&times;</button>
        </div>
      )}
      <div className="rest-page-inner">
        <div className="section-head">
          <div>
            <h1>{selected ? selected.name : 'Restaurants'}</h1>
            {!selected && (
              <p className="hint">Showing {filteredRestaurants.length} of {restaurants.length} restaurants</p>
            )}
          </div>
          <div className="head-actions">
            {!selected && restaurants.length > 0 && (
              <motion.button type="button" whileTap={{ scale: 0.96 }} className="secondary-btn surprise-btn" onClick={surpriseMe}>🎲 Surprise Me</motion.button>
            )}
            {selected && (
              <button
                type="button"
                className={`secondary-btn fav-btn ${favorites.includes(selected.id) ? 'on' : ''}`}
                onClick={() => toggleFavorite(selected.id)}
              >
                {favorites.includes(selected.id) ? '♥ Saved' : '♡ Save'}
              </button>
            )}
            {selected && onViewOnMap && (
              <button type="button" className="secondary-btn" onClick={() => onViewOnMap(selected)}>Show on map</button>
            )}
            {selected && <button className="link" onClick={() => { setSelected(null); setVoiceError(''); }}>Back to all</button>}
          </div>
        </div>

        {cartError && <p className="error" role="alert">{cartError}</p>}
        {voiceError && <p className="error" role="alert">{voiceError}</p>}

        {!selected ? (
          <>
            <FoodCarousel
              activeCategory={activeCategory}
              onSelectCategory={handleSelectCategory}
              onClearCategory={() => { setActiveCategory(''); setQuery(''); }}
              onNotify={notify}
            />
            <div className="safe-toggle-row">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                className={`safe-pill-btn ${safeOnly ? 'on' : ''}`}
                aria-pressed={safeOnly}
                onClick={() => setSafeOnly((v) => !v)}
              >
                <span>🛡️ Safe for my allergies</span>
                {userAllergens.length > 0 && <small>({userAllergens.map((a) => a.replace('_', ' ')).join(', ')})</small>}
              </motion.button>
            </div>
            <div className="filter-bar">
            <div className="search-box">
              <svg className="search-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setVoiceError(''); }}
                placeholder="Search restaurants, cuisine, or city..."
                aria-label="Search restaurants"
              />
              {query && <button type="button" className="clear-btn" onClick={() => setQuery('')} aria-label="Clear search">&times;</button>}
              <VoiceButton
                label="Voice search restaurants"
                onTranscript={(text) => { setQuery(text); setVoiceError(''); }}
                onError={setVoiceError}
              />
            </div>

            <select aria-label="Filter by state" value={stateFilter} onChange={(e) => handleStateChange(e.target.value)}>
              <option value="ALL">All States ({states.length})</option>
              {states.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>

            <select aria-label="Filter by city" value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}>
              <option value="ALL">All Districts</option>
              {stateFilter === 'ALL'
                ? stateGroups.map(([st, list]) => (
                    <optgroup key={st} label={st}>
                      {list.map((c) => <option key={c} value={c}>{c}{cityCounts[c] ? ` (${cityCounts[c]})` : ''}</option>)}
                    </optgroup>
                  ))
                : availableCities.map((c) => (
                    <option key={c} value={c}>{c}{cityCounts[c] ? ` (${cityCounts[c]})` : ''}</option>
                  ))}
            </select>

            <select aria-label="Filter by type" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="ALL">All types</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <select aria-label="Filter by cuisine" value={cuisineFilter} onChange={(e) => setCuisineFilter(e.target.value)}>
              <option value="ALL">All cuisines</option>
              {cuisines.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <select aria-label="Minimum rating" value={minRating} onChange={(e) => setMinRating(e.target.value)}>
              <option value="0">Any rating</option>
              <option value="4.0">4.0+ ★</option>
              <option value="4.3">4.3+ ★</option>
              <option value="4.5">4.5+ ★</option>
            </select>

            <select aria-label="Max delivery time" value={maxEta} onChange={(e) => setMaxEta(e.target.value)}>
              <option value="0">Any delivery time</option>
              <option value="12">≤ 12 min</option>
              <option value="15">≤ 15 min</option>
              <option value="20">≤ 20 min</option>
            </select>

            <select aria-label="Sort restaurants" value={sortBy} onChange={(e) => setSortBy(e.target.value as 'rating' | 'eta' | 'name')}>
              <option value="rating">Sort: Rating</option>
              <option value="eta">Sort: Fastest</option>
              <option value="name">Sort: Name (A–Z)</option>
            </select>

            <label className="chip-toggle">
              <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
              <span>Open only</span>
            </label>

            <label className="chip-toggle">
              <input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} />
              <span>♥ Saved{favorites.length ? ` (${favorites.length})` : ''}</span>
            </label>

            {hasRestaurantFilters && (
              <button type="button" className="link reset-btn" onClick={resetRestaurantFilters}>Reset</button>
            )}
          </div>

          {filteredRestaurants.length === 0 ? (
            <div className="empty-state">
              <p className="hint">No restaurants match your search or filters.</p>
              {hasRestaurantFilters && <button type="button" className="secondary-btn" onClick={resetRestaurantFilters}>Clear filters</button>}
            </div>
          ) : (
            <>
              <div className="restaurant-grid">
                {visibleRestaurants.map((r, idx) => (
                <motion.article
                  className={`restaurant-card ${!r.is_open ? 'is-closed' : ''}`}
                  key={r.id}
                  initial={idx < 12 ? { opacity: 0, y: 12 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx < 12 ? idx * 0.03 : 0, ease: [0.22, 1, 0.36, 1] }}
                >
                  <button className="restaurant-card-main" onClick={() => openRestaurant(r)}>
                    <div className="rest-cover-wrap">
                      <img
                        src={coverMap.get(r.id) ?? getRestaurantCover(r.name, r.cuisines, r.id)}
                        alt={r.name}
                        loading="lazy"
                        className="rest-cover-img"
                        onError={(e) => {
                          const img = e.currentTarget as HTMLImageElement;
                          if (!img.dataset.fb) {
                            img.dataset.fb = '1';
                            img.src = getFallbackCover(r.id, img.src);
                          }
                        }}
                      />
                      <span className="rest-cover-rating">{r.rating.toFixed(1)} ★</span>
                      {!r.is_open && <div className="rest-closed-overlay"><span>Closed</span></div>}
                    </div>
                    <div className="restaurant-card-top">
                      <strong>{r.name}</strong>
                    </div>
                    <small>{r.category && r.category !== 'Restaurant' ? `${r.category} · ` : ''}{r.cuisines.join(', ')}</small>
                    {r.address && <small className="rest-addr">{r.address}</small>}
                    <div className="restaurant-meta-line">
                      <span>{r.city}</span>
                      <span>·</span>
                      <span>{r.delivery_min} min</span>
                      <span>·</span>
                      <span>₹{costForTwo(r)} for two</span>
                    </div>
                    <div className="restaurant-badges-row">
                      {r.rating >= 4.7 && <span className="perk-badge top">Top Rated</span>}
                      {r.delivery_min <= 12 && <span className="perk-badge fast">Fast</span>}
                      <span className={`status-pill ${r.is_open ? 'open' : 'closed'}`}>{r.is_open ? 'Open' : 'Closed'}</span>
                    </div>
                  </button>
                  <div className="restaurant-card-foot">
                    <button
                      type="button"
                      className={`fav-icon-btn ${favorites.includes(r.id) ? 'on' : ''}`}
                      onClick={() => toggleFavorite(r.id)}
                      aria-label={favorites.includes(r.id) ? `Remove ${r.name} from favorites` : `Save ${r.name} to favorites`}
                      title={favorites.includes(r.id) ? 'Saved' : 'Save to favorites'}
                    >
                      {favorites.includes(r.id) ? '♥ Saved' : '♡ Save'}
                    </button>
                    <button type="button" className="link" onClick={() => openRestaurant(r)}>
                      {r.is_open ? 'View Menu' : 'Closed'}
                    </button>
                    {onViewOnMap && (
                      <button type="button" className="link" onClick={() => onViewOnMap(r)}>View on map</button>
                    )}
                  </div>
                </motion.article>
              ))}
              </div>
              {filteredRestaurants.length > visibleCount && (
                <div className="load-more-wrap">
                  <button type="button" className="secondary-btn load-more-btn" onClick={() => setVisibleCount((n) => n + 48)}>
                    Show 48 more ({filteredRestaurants.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <div className="menu-view">
          {/* Spacious Restaurant Hero Header */}
          <div className="menu-hero-card">
            <img
              src={coverMap.get(selected.id) ?? getRestaurantCover(selected.name, selected.cuisines, selected.id)}
              alt={selected.name}
              className="menu-hero-cover"
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                if (!img.dataset.fb) {
                  img.dataset.fb = '1';
                  img.src = getFallbackCover(selected.id, img.src);
                }
              }}
            />
            <div className="menu-hero-info">
              <div className="menu-hero-badges">
                <span className={`status-pill ${selected.is_open ? 'open' : 'closed'}`}>
                  {selected.is_open ? 'Open now • Closes 2:00 am' : 'Closed right now'}
                </span>
                <span className="menu-fssai-pill">✓ FSSAI Licensed</span>
              </div>
              <h2>{selected.name}</h2>
              <p className="menu-hero-meta">
                <strong>{selected.rating.toFixed(1)} ★</strong>
                {selected.reviews ? ` (${selected.reviews} reviews)` : ''}
                {' · '}₹{costForTwo(selected)} for two
                {' · '}{selected.delivery_min}–{selected.delivery_min + 5} mins
                {' · '}{selected.cuisines.join(', ')}
              </p>
              {(selected.address || selected.phone) && (
                <p className="hint rest-detail-meta">
                  {selected.city}{selected.address ? ` · ${selected.address}` : ''}
                  {selected.phone ? ` · 📞 ${selected.phone}` : ''}
                </p>
              )}
              {!selected.is_open && (
                <p className="menu-closed-note">Ordering is disabled while this restaurant is closed.</p>
              )}
            </div>
          </div>

          <div className="filter-bar menu-filter-bar">
            <div className="search-box">
              <svg className="search-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                value={menuQuery}
                onChange={(e) => { setMenuQuery(e.target.value); setVoiceError(''); }}
                placeholder="Search for dishes..."
                aria-label="Search menu items"
              />
              {menuQuery && <button type="button" className="clear-btn" onClick={() => setMenuQuery('')} aria-label="Clear menu search">&times;</button>}
              <VoiceButton
                label="Voice search menu"
                onTranscript={(text) => { setMenuQuery(text); setVoiceError(''); }}
                onError={setVoiceError}
              />
            </div>

            <label className="chip-toggle"><input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} /><span>Veg Only</span></label>
            <label className="chip-toggle"><input type="checkbox" checked={jainOnly} onChange={(e) => setJainOnly(e.target.checked)} /><span>Jain-friendly</span></label>
            <label className="chip-toggle"><input type="checkbox" checked={bestsellerOnly} onChange={(e) => setBestsellerOnly(e.target.checked)} /><span>★ Bestseller</span></label>
            <label className="chip-toggle"><input type="checkbox" checked={menuSafeOnly} onChange={(e) => setMenuSafeOnly(e.target.checked)} /><span>🛡️ Safe for my allergies</span></label>

            <select aria-label="Max price" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)}>
              <option value="0">Any price</option>
              <option value="150">Under ₹150</option>
              <option value="250">Under ₹250</option>
              <option value="400">Under ₹400</option>
            </select>

            <select aria-label="Sort menu" value={menuSort} onChange={(e) => setMenuSort(e.target.value as 'default' | 'price_asc' | 'price_desc' | 'eta')}>
              <option value="default">Sort: Default</option>
              <option value="price_asc">Price: Low to high</option>
              <option value="price_desc">Price: High to low</option>
              <option value="eta">Fastest ETA</option>
            </select>

            {hasMenuFilters && (
              <button type="button" className="link reset-btn" onClick={resetMenuFilters}>Reset</button>
            )}
          </div>

          {menuLoading ? (
            <div className="menu-list">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rest-skel-card" style={{ height: 108 }}><div className="rest-skel-line w-70 shimmer" /><div className="rest-skel-line w-50 shimmer" /></div>
              ))}
            </div>
          ) : error ? <p className="error" role="alert">{error}</p> : filteredItems.length === 0 ? (
            <div className="empty-state">
              <p className="hint">{items.length === 0 ? 'No safe menu items available.' : 'No dishes match your search or filters.'}</p>
              {hasMenuFilters && items.length > 0 && <button type="button" className="secondary-btn" onClick={resetMenuFilters}>Clear filters</button>}
            </div>
          ) : (
            <div className="menu-list">
              {filteredItems.map((item, idx) => {
                const qty = cartQtyFor(item.id);
                const blockReason = dishBlockReason(item);
                const isBestseller = idx % 3 === 0;
                const spiceLabel = item.spice_level >= 3 ? '🌶️🌶️ Spicy' : item.spice_level === 2 ? '🌶️ Medium' : item.spice_level === 1 ? 'Mild' : '';
                const busy = busyItemId === item.id;
                return (
                  <article className={`menu-item ${blockReason ? 'is-blocked' : ''}`} key={item.id}>
                    <div className="dish-thumb-wrap">
                      <img
                        className="dish-thumb"
                        src={getDishImage(item.name, item.is_veg)}
                        alt={item.name}
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).src = FALLBACK_FOOD_IMAGE; }}
                      />
                      <span className={`vegmark dish-thumb-veg ${item.is_veg ? 'veg' : 'nonveg'}`} aria-label={item.is_veg ? 'Vegetarian' : 'Non-vegetarian'} />
                    </div>
                    <div className="dish-body">
                      <div className="dish-title-row">
                        <h3>{item.name}</h3>
                        {isBestseller && <span className="dish-bestseller">★ Bestseller</span>}
                      </div>
                      <p>{item.description}</p>
                      <div className="dish-tags-row">
                        <strong className="dish-price">₹{item.price_rupees}</strong>
                        <span>· {item.eta_min} min</span>
                        {spiceLabel && <span className="dish-spice">{spiceLabel}</span>}
                        {item.allergens && item.allergens.map((a) => (
                          <span key={a} className="dish-allergen-pill">Contains {a.replace('_', ' ')}</span>
                        ))}
                      </div>
                      {blockReason && <span className="dish-block-pill">⚠ {blockReason}</span>}
                    </div>
                    <div className="dish-action-col">
                      {!selected.is_open ? (
                        <button type="button" className="dish-add-btn" disabled>Closed</button>
                      ) : blockReason ? (
                        <button type="button" className="dish-add-btn blocked" disabled>Blocked</button>
                      ) : qty > 0 ? (
                        <div className="dish-qty-stepper" role="group" aria-label={`Quantity for ${item.name}`}>
                          <button type="button" disabled={busy} onClick={() => decItem(item.id)} aria-label="Decrease">−</button>
                          <span>{qty}</span>
                          <button type="button" disabled={busy || qty >= 10} onClick={() => addItem(item.id)} aria-label="Increase">+</button>
                        </div>
                      ) : (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          className="dish-add-btn"
                          disabled={busy}
                          onClick={() => addItem(item.id)}
                        >
                          ADD
                        </motion.button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Similar Restaurants Nearby Strip */}
          {similarRestaurants.length > 0 && (
            <section className="similar-rest-sec" aria-label="Similar Restaurants Nearby">
              <h3>Similar Restaurants Nearby</h3>
              <div className="similar-rest-strip">
                {similarRestaurants.map((sr) => (
                  <button
                    key={sr.id}
                    type="button"
                    className="similar-rest-card"
                    onClick={() => { openRestaurant(sr); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  >
                    <strong>{sr.name}</strong>
                    <small>{sr.cuisines.slice(0, 2).join(', ')}</small>
                    <div className="similar-rest-meta">
                      <span>{sr.rating.toFixed(1)} ★</span>
                      <span>·</span>
                      <span>{sr.delivery_min} min</span>
                      <span>·</span>
                      <span>{sr.city}</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      </div>
      <Footer onSelectCity={handleFooterCity} onNavigate={onNavigate} onOpenPage={onOpenPage} />
    </section>
  );
}
