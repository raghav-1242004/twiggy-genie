import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export const COIN_EXPIRY_DAYS = 4;
export const COIN_EXPIRY_MS = COIN_EXPIRY_DAYS * 24 * 60 * 60 * 1000;

export interface WalletEntry {
  id: string;
  label: string;
  coins: number;
  date: string;
  earnedAt?: string;
  expiresAt?: string;
}

export interface WalletState {
  coins: number;
  lastSpinDate: string | null;
  history: WalletEntry[];
}

export function isEntryExpired(entry: WalletEntry, now = Date.now()) {
  if (!entry.expiresAt) return false;
  return new Date(entry.expiresAt).getTime() <= now;
}

export function computeActiveCoins(history: WalletEntry[], now = Date.now()) {
  return history.reduce((sum, entry) => (isEntryExpired(entry, now) ? sum : sum + entry.coins), 0);
}

function formatExpiry(entry: WalletEntry) {
  if (!entry.expiresAt) return '';
  const diffMs = new Date(entry.expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hours >= 24) {
    const days = Math.ceil(hours / 24);
    return `Expires in ${days}d`;
  }
  return `Expires in ${hours}h`;
}

export const SLICES = [
  { label: '10 Coins', coins: 10, color: '#2A2A2A', text: '#FFFFFF' },
  { label: '25 Coins', coins: 25, color: '#E10600', text: '#FFFFFF' },
  { label: '50 Coins', coins: 50, color: '#C0C0C0', text: '#2A2A2A' },
  { label: '15 Coins', coins: 15, color: '#2A2A2A', text: '#C0C0C0' },
  { label: '100 Coins', coins: 100, color: '#E10600', text: '#FFFFFF' },
  { label: '20 Coins', coins: 20, color: '#2A2A2A', text: '#FFFFFF' },
  { label: '75 Coins', coins: 75, color: '#C0C0C0', text: '#2A2A2A' },
  { label: '30 Coins', coins: 30, color: '#2A2A2A', text: '#E10600' },
];

export function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function walletKey(email?: string) {
  return `twiggy_wallet_${email || 'default'}`;
}

export function readWallet(email?: string): WalletState {
  try {
    const raw = localStorage.getItem(walletKey(email));
    if (raw) {
      const parsed = JSON.parse(raw);
      const history: WalletEntry[] = Array.isArray(parsed.history)
        ? parsed.history.map((e: WalletEntry) => {
            if (e.expiresAt) return e;
            const base = e.earnedAt ? new Date(e.earnedAt).getTime() : Number(e.id) || Date.now();
            return {
              ...e,
              earnedAt: new Date(base).toISOString(),
              expiresAt: new Date(base + COIN_EXPIRY_MS).toISOString(),
            };
          })
        : [];
      const activeCoins = history.length > 0 ? computeActiveCoins(history) : (typeof parsed.coins === 'number' ? parsed.coins : 0);
      return {
        coins: activeCoins,
        lastSpinDate: typeof parsed.lastSpinDate === 'string' ? parsed.lastSpinDate : null,
        history,
      };
    }
  } catch { /* ignore */ }
  return { coins: 0, lastSpinDate: null, history: [] };
}

export function saveWallet(email: string | undefined, state: WalletState) {
  try { localStorage.setItem(walletKey(email), JSON.stringify(state)); } catch { /* ignore */ }
}

function timeUntilMidnight() {
  const now = new Date();
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const diff = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

const SLICE_DEG = 360 / SLICES.length;

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startAngle));
  const y1 = cy + r * Math.sin(rad(startAngle));
  const x2 = cx + r * Math.cos(rad(endAngle));
  const y2 = cy + r * Math.sin(rad(endAngle));
  const large = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
}

export default function SpinWalletModal({
  open,
  initialView = 'spin',
  wallet,
  onClose,
  onWin,
}: {
  open: boolean;
  initialView?: 'spin' | 'wallet';
  wallet: WalletState;
  onClose: () => void;
  onWin: (coins: number, label: string) => void;
}) {
  const [view, setView] = useState<'spin' | 'wallet'>(initialView);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [winMsg, setWinMsg] = useState('');
  const [showConfetti, setShowConfetti] = useState(false);
  const [countdown, setCountdown] = useState(timeUntilMidnight);

  const canSpin = wallet.lastSpinDate !== todayKey();

  useEffect(() => {
    if (open) {
      setView(initialView);
      setWinMsg('');
      setShowConfetti(false);
    }
  }, [open, initialView]);

  useEffect(() => {
    if (!open || canSpin) return;
    const t = setInterval(() => setCountdown(timeUntilMidnight()), 1000);
    return () => clearInterval(t);
  }, [open, canSpin]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !spinning) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, spinning, onClose]);

  const confettiPieces = useMemo(
    () => Array.from({ length: 18 }, (_, i) => ({
      id: i,
      left: `${10 + ((i * 19) % 80)}%`,
      delay: `${(i % 6) * 0.06}s`,
      color: ['#E10600', '#2A2A2A', '#C0C0C0'][i % 3],
    })),
    [],
  );

  function handleSpin() {
    if (spinning || !canSpin) return;
    setSpinning(true);
    setWinMsg('');
    setShowConfetti(false);

    // Weighted random pick (slightly nicer odds for fun demos while keeping 100 special)
    const weights = [16, 20, 14, 16, 4, 16, 6, 8];
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    let winIndex = 0;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) { winIndex = i; break; }
    }

    // Align winning slice center straight under the top pointer (0 deg)
    const sliceCenter = winIndex * SLICE_DEG + SLICE_DEG / 2;
    const extraSpins = 360 * 6;
    const targetMod = (360 - sliceCenter) % 360;
    const currentMod = rotation % 360;
    const delta = extraSpins + ((targetMod - currentMod + 360) % 360);
    const nextRotation = rotation + delta;
    setRotation(nextRotation);

    setTimeout(() => {
      const prize = SLICES[winIndex];
      onWin(prize.coins, prize.label);
      setWinMsg(`🎉 You won +${prize.coins} Twiggy Coins! Valid for ${COIN_EXPIRY_DAYS} days.`);
      setShowConfetti(true);
      setSpinning(false);
    }, 4200);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sp-overlay"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => { if (!spinning) onClose(); }}
        >
          <motion.div
            className="sp-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Daily Spin and Twiggy Wallet"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
        {showConfetti && (
          <div className="sp-confetti" aria-hidden="true">
            {confettiPieces.map((c) => (
              <i key={c.id} style={{ left: c.left, animationDelay: c.delay, background: c.color }} />
            ))}
          </div>
        )}

        <header className="sp-head">
          <div>
            <h2>{view === 'spin' ? 'Daily Spin & Win' : 'Twiggy Wallet'}</h2>
            <p className="hint">One free spin every day · Collect coins in your wallet</p>
          </div>
          <button type="button" className="ord-drawer-close" disabled={spinning} onClick={onClose} aria-label="Close modal">&times;</button>
        </header>

        <div className="sp-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={view === 'spin'} className={view === 'spin' ? 'on' : ''} onClick={() => setView('spin')}>
            🎡 Daily Spin
          </button>
          <button type="button" role="tab" aria-selected={view === 'wallet'} className={view === 'wallet' ? 'on' : ''} onClick={() => setView('wallet')}>
            🪙 Wallet ({wallet.coins})
          </button>
        </div>

        {view === 'spin' ? (
          <div className="sp-body">
            <div className="sp-wheel-wrap">
              <div className="sp-pointer" aria-hidden="true" />
              <div
                className="sp-wheel"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning ? 'transform 4.1s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none',
                }}
              >
                <svg viewBox="0 0 260 260" width="260" height="260" aria-label="Prize wheel">
                  {SLICES.map((s, idx) => {
                    const start = idx * SLICE_DEG;
                    const end = start + SLICE_DEG;
                    const mid = start + SLICE_DEG / 2;
                    const rad = ((mid - 90) * Math.PI) / 180;
                    const tx = 130 + 82 * Math.cos(rad);
                    const ty = 130 + 82 * Math.sin(rad);
                    return (
                      <g key={s.label}>
                        <path d={describeSlice(130, 130, 126, start, end)} fill={s.color} stroke="#FFFFFF" strokeWidth="2.5" />
                        <text
                          x={tx}
                          y={ty}
                          fill={s.text}
                          fontSize="12"
                          fontWeight="800"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${mid}, ${tx}, ${ty})`}
                        >
                          {s.coins} 🪙
                        </text>
                      </g>
                    );
                  })}
                  <circle cx="130" cy="130" r="24" fill="#FFFFFF" stroke="#2A2A2A" strokeWidth="4" />
                  <text x="130" y="131" textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="900" fill="#2A2A2A">SPIN</text>
                </svg>
              </div>
            </div>

            {winMsg && (
              <div className="sp-win-banner" role="status">
                {winMsg}
              </div>
            )}

            {canSpin ? (
              <button type="button" className="pf-primary sp-spin-btn" disabled={spinning} onClick={handleSpin}>
                {spinning ? 'Spinning…' : 'Spin Now (1 Free Today)'}
              </button>
            ) : (
              <div className="sp-locked">
                <strong>Today&apos;s spin used!</strong>
                <span>Come back in <code>{countdown}</code> for your next free spin.</span>
              </div>
            )}
          </div>
        ) : (
          <div className="sp-body">
            <div className="sp-wallet-hero">
              <span className="sp-wallet-label">Available Twiggy Coins</span>
              <div className="sp-wallet-bal">
                <span>🪙</span>
                <strong>{wallet.coins}</strong>
              </div>
              <small>Reward preview value: ₹{wallet.coins} · Spin coins expire after {COIN_EXPIRY_DAYS} days</small>
            </div>

            <div className="sp-history">
              <h3>Coin History</h3>
              {wallet.history.length === 0 ? (
                <p className="hint">No coins earned yet. Spin the daily wheel to collect your first reward!</p>
              ) : (
                <ul>
                  {wallet.history.slice(0, 10).map((item) => {
                    const expired = isEntryExpired(item);
                    const expiryText = formatExpiry(item);
                    return (
                      <li key={item.id} className={expired ? 'expired' : ''}>
                        <div>
                          <strong>{item.label}</strong>
                          <small>
                            {item.date}
                            {expiryText && (
                              <span className={`sp-exp-pill ${expired ? 'dead' : ''}`}> · {expiryText}</span>
                            )}
                          </small>
                        </div>
                        <span className={`sp-hist-amt ${expired ? 'dead' : ''}`}>{expired ? '0' : `+${item.coins}`} 🪙</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
