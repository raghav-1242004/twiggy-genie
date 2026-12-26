import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { api, getToken, setToken, watchCart, type Cart, type Profile, type Restaurant } from './api';
import {
  consumeWelcomeWish,
  getVoiceMuted,
  orderMilestoneMessage,
  pickFunnyLine,
  setVoiceMuted,
  speakText,
  TEST_FUNNY_EVENT,
  VOICE_MUTE_EVENT,
  welcomeMessage,
} from './voiceAdvisor';
import Login from './components/Login';
import Chat from './components/Chat';
import CartPanel from './components/CartPanel';
import CartPage from './components/CartPage';
import Restaurants from './components/Restaurants';
import MapView from './components/MapView';
import Orders from './components/Orders';
import ProfileView from './components/Profile';
import CommandPalette from './components/CommandPalette';
import GenieWidget from './components/GenieWidget';
import SpinWalletModal, { COIN_EXPIRY_MS, computeActiveCoins, readWallet, saveWallet, todayKey, type WalletState } from './components/SpinWalletModal';
import FooterPage, { type FooterSlug } from './components/FooterPage';
import AdminCRM from './components/AdminCRM';

type Theme = 'light' | 'dark';

function readInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('twiggy_theme_v2');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch { /* storage blocked */ }
  return 'dark';
}

export default function App() {
  const [signedIn, setSignedIn] = useState(!!getToken());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [tab, setTab] = useState<'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart'>('chat');
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const [mapFocusId, setMapFocusId] = useState<number | null>(null);
  const [trackOrderId, setTrackOrderId] = useState<number | null>(null);
  const [pendingRestaurant, setPendingRestaurant] = useState<Restaurant | null>(null);
  const [pendingCity, setPendingCity] = useState<string | null>(null);
  const [footerPage, setFooterPage] = useState<FooterSlug | null>(null);
  const [adminOpen, setAdminOpen] = useState(() => {
    try { return window.location.hash === '#/admin' || window.location.pathname === '/admin'; } catch { return false; }
  });
  const [cmdOpen, setCmdOpen] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletState>(() => readWallet());
  const [spinOpen, setSpinOpen] = useState(false);
  const [spinView, setSpinView] = useState<'spin' | 'wallet'>('spin');
  const [coinsMenuOpen, setCoinsMenuOpen] = useState(false);
  const [redeemArmed, setRedeemArmed] = useState(false);
  const [voiceMuted, setVoiceMutedState] = useState(() => getVoiceMuted());
  const [funnyBanner, setFunnyBanner] = useState<string | null>(null);
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);
  const seenMilestones = useRef<Set<string>>(new Set());

  useEffect(() => {
    const syncMute = () => setVoiceMutedState(getVoiceMuted());
    window.addEventListener(VOICE_MUTE_EVENT, syncMute);
    return () => window.removeEventListener(VOICE_MUTE_EVENT, syncMute);
  }, []);

  // Trigger automatic welcome wish after login/signup
  useEffect(() => {
    if (!signedIn) return;
    const wish = consumeWelcomeWish();
    if (!wish) return;
    const msg = welcomeMessage(wish.name, wish.isSignup);
    setWelcomeBanner(msg);
    const tSpeak = setTimeout(() => speakText(msg), 350);
    const tHide = setTimeout(() => setWelcomeBanner(null), 9000);
    return () => { clearTimeout(tSpeak); clearTimeout(tHide); };
  }, [signedIn]);

  // Funny hunger reminder every 15 minutes (plus instant test event)
  useEffect(() => {
    if (!signedIn) return;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerFunny = (speak = false) => {
      const line = pickFunnyLine();
      setFunnyBanner(line);
      if (speak && !getVoiceMuted()) speakText(line);
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setFunnyBanner(null), 8000);
    };
    const interval = setInterval(() => triggerFunny(false), 5 * 60 * 1000);
    const onTest = () => triggerFunny(true);
    window.addEventListener(TEST_FUNNY_EVENT, onTest);
    return () => {
      clearInterval(interval);
      if (hideTimer) clearTimeout(hideTimer);
      window.removeEventListener(TEST_FUNNY_EVENT, onTest);
    };
  }, [signedIn]);

  // Periodic live order ETA / status voice milestone updates (every 60s)
  useEffect(() => {
    if (!signedIn) return;
    const checkOrders = () => {
      api.orders()
        .then((rows) => {
          for (const o of rows.slice(0, 3)) {
            const st = (o.status || '').toLowerCase();
            if (st.includes('cancel')) continue;
            const milestone =
              st.includes('deliver') ? 'delivered'
              : o.minutes_remaining > 0 && o.minutes_remaining <= 5 ? '5min'
              : st.includes('out') || st.includes('way') ? 'out'
              : st.includes('prepar') ? 'prep'
              : st.includes('accept') ? 'accept'
              : '';
            if (!milestone) continue;
            const key = `${o.order_id}:${milestone}`;
            if (seenMilestones.current.has(key)) continue;
            seenMilestones.current.add(key);
            const msg = orderMilestoneMessage(o.status, o.minutes_remaining);
            if (msg) {
              setWelcomeBanner(msg);
              setTimeout(() => setWelcomeBanner(null), 7000);
              speakText(msg);
              break;
            }
          }
        })
        .catch(() => { /* ignore polling failure */ });
    };
    const t = setInterval(checkOrders, 60000);
    return () => clearInterval(t);
  }, [signedIn]);

  useEffect(() => {
    setWallet(readWallet(profile?.email));
  }, [profile?.email]);

  const canSpinToday = wallet.lastSpinDate !== todayKey();
  const coinsToFreebie = Math.max(0, 50 - wallet.coins);
  const freebiePct = Math.min(100, Math.round((wallet.coins / 50) * 100));

  const addWalletCoins = useCallback((coins: number, label: string, markSpun = false) => {
    setWallet((prev) => {
      const now = Date.now();
      const nextHistory = [
        {
          id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
          label,
          coins,
          date: new Date(now).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
          earnedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + COIN_EXPIRY_MS).toISOString(),
        },
        ...prev.history,
      ];
      const next: WalletState = {
        coins: computeActiveCoins(nextHistory, now),
        lastSpinDate: markSpun ? todayKey() : prev.lastSpinDate,
        history: nextHistory,
      };
      saveWallet(profile?.email, next);
      return next;
    });
  }, [profile?.email]);

  const handleSpinWin = useCallback((coins: number, label: string) => {
    addWalletCoins(coins, `Daily Spin (${label})`, true);
  }, [addWalletCoins]);

  const handleOrderCoins = useCallback((redeemed: boolean) => {
    if (redeemed) {
      addWalletCoins(-50, 'Redeemed on Order', false);
      setRedeemArmed(false);
    }
    addWalletCoins(10, 'Order Bonus Coins', false);
  }, [addWalletCoins]);

  useEffect(() => {
    if (!signedIn) return;
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [signedIn]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('twiggy_theme_v2', theme); } catch { /* ignore */ }
  }, [theme]);

  useEffect(() => {
    if (!signedIn) return;
    api.me().then(setProfile).catch(() => {});
    api.cart().then(setCart).catch(() => {});
    return watchCart(setCart); // live updates, whoever changes the cart
  }, [signedIn]);

  // Safety net for the live stream: refetch whenever the agent finishes a tool call.
  const refreshCart = useCallback(() => { api.cart().then(setCart).catch(() => {}); }, []);
  const clearPendingRestaurant = useCallback(() => setPendingRestaurant(null), []);
  const clearPendingCity = useCallback(() => setPendingCity(null), []);
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#/admin') setAdminOpen(true);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const clearTrackOrder = useCallback(() => setTrackOrderId(null), []);
  const goTab = useCallback((t: 'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart') => { setAdminOpen(false); setFooterPage(null); setTab(t); }, []);
  const openFooterPage = useCallback((slug: FooterSlug) => { setAdminOpen(false); setFooterPage(slug); }, []);
  const selectCityFromFooter = useCallback((city: string) => { setAdminOpen(false); setFooterPage(null); setPendingCity(city); setTab('restaurants'); }, []);
  const openOnMap = useCallback((r: Restaurant) => { setFooterPage(null); setTrackOrderId(null); setMapFocusId(r.id); setTab('map'); }, []);
  const trackOnMap = useCallback((orderId: number) => { setFooterPage(null); setMapFocusId(null); setTrackOrderId(orderId); setTab('map'); }, []);
  const openMenuFromMap = useCallback((r: Restaurant) => { setFooterPage(null); setPendingRestaurant(r); setTab('restaurants'); }, []);
  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  if (!signedIn) return <Login onDone={() => setSignedIn(true)} theme={theme} onToggleTheme={toggleTheme} />;

  const logout = () => { setToken(null); setSignedIn(false); setProfile(null); setCart(null); };

  return (
    <MotionConfig reducedMotion="user">
    <div className="app">
      <header className="bar">
        <button type="button" className="brand-btn" onClick={() => goTab('chat')} aria-label="Twiggy Genie Home">
          <img src="/twiggy-logo.png" alt="Twiggy Genie" className="brand-logo-img" />
          <span className="wordmark">twiggy<span className="genie">genie</span></span>
        </button>
        <nav className="tabs" aria-label="Sections">
          {([
            ['chat', 'Chat'],
            ['restaurants', 'Restaurants'],
            ['map', 'Map'],
            ['orders', 'My Orders'],
            ['profile', 'Profile'],
            ['cart', `Cart${cart?.item_count ? ` (${cart.item_count})` : ''}`],
          ] as const).map(([key, label]) => {
            const isActive = !adminOpen && !footerPage && tab === key;
            return (
              <button
                key={key}
                type="button"
                className={isActive ? 'on' : ''}
                onClick={() => {
                  if (key === 'map') { setMapFocusId(null); setTrackOrderId(null); }
                  goTab(key);
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavPill"
                    className="nav-pill-bg"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                  />
                )}
                <span className="nav-pill-label">{label}</span>
              </button>
            );
          })}
        </nav>
        <div className="who">
          <button
            type="button"
            className={`spin-top-btn ${canSpinToday ? 'ready' : ''}`}
            onClick={() => { setSpinView('spin'); setSpinOpen(true); }}
            title={canSpinToday ? '1 free spin available today!' : 'Daily spin used — come back tomorrow'}
          >
            <span>🎡 Spin</span>
            {canSpinToday && <i className="spin-dot" aria-hidden="true" />}
          </button>
          <div className="wallet-pop-wrap">
            <button
              type="button"
              className="wallet-pill"
              aria-expanded={coinsMenuOpen}
              onClick={() => setCoinsMenuOpen((v) => !v)}
              title="Twiggy Coins & Rewards"
            >
              <span>🪙 {wallet.coins}</span>
            </button>
            {coinsMenuOpen && (
              <div className="wallet-popover" role="dialog" aria-label="Coins to Freebie">
                <div className="wp-top">
                  <strong>🪙 {wallet.coins} Coins</strong>
                  <button type="button" className="wp-close" onClick={() => setCoinsMenuOpen(false)} aria-label="Close">&times;</button>
                </div>
                <p className="wp-msg">
                  {coinsToFreebie > 0
                    ? `${coinsToFreebie} more coins to unlock Free Delivery & ₹50 OFF!`
                    : '🎉 Unlocked! Redeem 50 Coins for ₹50 OFF!'}
                </p>
                <div className="wp-bar" role="progressbar" aria-valuenow={freebiePct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="wp-bar-fill" style={{ width: `${freebiePct}%` }} />
                </div>
                <div className="wp-btns">
                  <button type="button" className="secondary-btn wp-btn" onClick={() => { setCoinsMenuOpen(false); setSpinView('spin'); setSpinOpen(true); }}>
                    Spin to Earn More
                  </button>
                  <button
                    type="button"
                    className="pf-primary wp-btn"
                    disabled={wallet.coins < 50}
                    onClick={() => { setCoinsMenuOpen(false); setRedeemArmed(true); setTab('cart'); }}
                  >
                    Redeem 50 Coins for ₹50 OFF
                  </button>
                </div>
                <button type="button" className="link wp-hist-link" onClick={() => { setCoinsMenuOpen(false); setSpinView('wallet'); setSpinOpen(true); }}>
                  View Wallet History →
                </button>
              </div>
            )}
          </div>
          <button type="button" className="cmd-trigger" onClick={() => setCmdOpen(true)} title="Quick search (Ctrl+K)" aria-label="Open quick search">
            <span>⌘K</span>
          </button>
          <button
            type="button"
            className="theme-btn"
            onClick={() => setVoiceMuted(!voiceMuted)}
            aria-label={voiceMuted ? 'Unmute Voice Advisor' : 'Mute Voice Advisor'}
            title={voiceMuted ? 'Unmute Voice Advisor' : 'Mute Voice Advisor'}
          >
            {voiceMuted ? '🔇' : '🔊'}
          </button>
          <button type="button" className="theme-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
            {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
          </button>
          {profile && <span>{profile.name}, {profile.city}</span>}
          <button className="link" onClick={logout}>Sign out</button>
        </div>
      </header>

      <AnimatePresence>
        {(funnyBanner || welcomeBanner) && (
          <motion.div
            className={`funny-banner ${funnyBanner ? 'funny' : 'welcome'}`}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="funny-banner-icon" aria-hidden="true">{funnyBanner ? '😂' : '✨'}</span>
            <span className="funny-banner-text">{funnyBanner || welcomeBanner}</span>
            {funnyBanner && (
              <button
                type="button"
                className="funny-order-btn"
                onClick={() => { setFunnyBanner(null); goTab('chat'); }}
              >
                Order Now
              </button>
            )}
            <button
              type="button"
              className="funny-close-btn"
              onClick={() => { setFunnyBanner(null); setWelcomeBanner(null); }}
              aria-label="Dismiss notification"
            >
              &times;
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main className={`panes show-${adminOpen ? 'page' : footerPage ? 'page' : tab}`}>
        {adminOpen ? (
          <AdminCRM
            profile={profile}
            walletCoins={wallet.coins}
            onBack={() => { setAdminOpen(false); if (window.location.hash === '#/admin') window.location.hash = ''; }}
            onViewRestaurants={() => { setAdminOpen(false); setFooterPage(null); setTab('restaurants'); if (window.location.hash === '#/admin') window.location.hash = ''; }}
          />
        ) : footerPage ? (
          <FooterPage
            slug={footerPage}
            onBack={() => goTab('restaurants')}
            onOpenPage={openFooterPage}
            onSelectCity={selectCityFromFooter}
            onNavigate={goTab}
            onLaunchPrompt={(p) => { setQueuedPrompt(p); goTab('chat'); }}
          />
        ) : (
          <>
            {tab === 'chat' && (
              <>
                <Chat profile={profile} onToolDone={refreshCart} initialPrompt={queuedPrompt} onClearInitialPrompt={() => setQueuedPrompt(null)} />
                <CartPanel cart={cart} onChange={setCart} profile={profile} onGoToCart={() => goTab('cart')} />
              </>
            )}
            {tab === 'restaurants' && (
              <Restaurants
                cart={cart}
                initialRestaurant={pendingRestaurant}
                onClearInitial={clearPendingRestaurant}
                initialCity={pendingCity}
                onClearInitialCity={clearPendingCity}
                onViewOnMap={openOnMap}
                onCartChange={refreshCart}
                userEmail={profile?.email}
                userDiet={profile?.diet ?? (profile?.vegetarian ? 'veg' : 'nonveg')}
                userAllergens={profile?.excludedAllergens ?? []}
                onNavigate={goTab}
                onOpenPage={openFooterPage}
              />
            )}
            {tab === 'map' && (
              <MapView
                profile={profile}
                focusRestaurantId={mapFocusId}
                trackOrderId={trackOrderId}
                onClearTrackOrder={clearTrackOrder}
                onOpenMenu={openMenuFromMap}
                onOpenOrders={() => goTab('orders')}
              />
            )}
            {tab === 'orders' && (
              <Orders
                onBrowseRestaurants={() => goTab('restaurants')}
                onReordered={() => { refreshCart(); goTab('chat'); }}
                onTrackOnMap={trackOnMap}
                onNavigate={goTab}
                onOpenPage={openFooterPage}
                onSelectCity={selectCityFromFooter}
              />
            )}
            {tab === 'profile' && (
              <ProfileView
                profile={profile}
                onSaved={setProfile}
                onNavigate={goTab}
                onOpenPage={openFooterPage}
                onSelectCity={selectCityFromFooter}
              />
            )}
            {tab === 'cart' && (
              <CartPage
                cart={cart}
                onChange={setCart}
                profile={profile}
                onAskGenie={() => goTab('chat')}
                onBrowseRestaurants={() => goTab('restaurants')}
                onChangeAddress={() => goTab('profile')}
                onOrderPlaced={() => goTab('orders')}
                walletCoins={wallet.coins}
                defaultRedeemCoins={redeemArmed && wallet.coins >= 50}
                onOrderCoins={handleOrderCoins}
                onOpenPage={openFooterPage}
                onSelectCity={selectCityFromFooter}
              />
            )}
          </>
        )}
      </main>
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={setTab}
        onOpenRestaurant={openMenuFromMap}
        onToggleTheme={toggleTheme}
        theme={theme}
        onQuickPrompt={(p) => { setQueuedPrompt(p); setTab('chat'); }}
      />
      <GenieWidget
        tab={tab}
        profile={profile}
        onToolDone={refreshCart}
        onOpenFullChat={() => setTab('chat')}
      />
      <SpinWalletModal
        open={spinOpen}
        initialView={spinView}
        wallet={wallet}
        onClose={() => setSpinOpen(false)}
        onWin={handleSpinWin}
      />
    </div>
    </MotionConfig>
  );
}
