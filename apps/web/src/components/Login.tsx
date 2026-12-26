import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api, setToken } from '../api';
import { queueWelcomeWish, unlockSpeech } from '../voiceAdvisor';
import PartnerOnboardingForm from './PartnerOnboardingForm';

type AuthMode = 'signin' | 'signup' | 'forgot';
type DietChoice = 'vegetarian' | 'nonveg' | 'vegan' | 'dairyfree';
type ToastState = { kind: 'success' | 'error'; message: string; id: number } | null;

const DEMO = [
  {
    email: 'priya@twiggy.test',
    name: 'Priya Sharma',
    initials: 'PS',
    tags: 'Vegetarian, no nuts • Gurugram',
  },
  {
    email: 'rahul@twiggy.test',
    name: 'Rahul Verma',
    initials: 'RV',
    tags: 'Eats everything • Bengaluru',
  },
  {
    email: 'meera@twiggy.test',
    name: 'Meera Iyer',
    initials: 'MI',
    tags: 'No dairy • Mumbai',
  },
];

const DIET_OPTIONS: { key: DietChoice; label: string; apiDiet: 'veg' | 'nonveg'; allergens: string[] }[] = [
  { key: 'vegetarian', label: 'Vegetarian', apiDiet: 'veg', allergens: [] },
  { key: 'nonveg', label: 'Non-Veg', apiDiet: 'nonveg', allergens: [] },
  { key: 'vegan', label: 'Vegan', apiDiet: 'veg', allergens: ['dairy', 'egg'] },
  { key: 'dairyfree', label: 'Dairy-Free', apiDiet: 'nonveg', allergens: ['dairy'] },
];

const REMEMBER_KEY = 'twiggy_remember_email';

const MailIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const LockIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const MapPinIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const EyeIcon = ({ off }: { off?: boolean }) => (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {off ? (
      <>
        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
        <line x1="2" y1="2" x2="22" y2="22" />
      </>
    ) : (
      <>
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    )}
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

function passwordStrength(pw: string): { label: string; score: number } {
  if (!pw) return { label: '', score: 0 };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const label = score <= 1 ? 'Weak' : score === 2 ? 'Fair' : score === 3 ? 'Good' : 'Strong';
  return { label, score };
}

function isValidEmail(val: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

export default function Login({
  onDone,
  theme = 'light',
  onToggleTheme,
}: {
  onDone: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [partnerModal, setPartnerModal] = useState(false);
  const [email, setEmail] = useState(() => {
    try { return localStorage.getItem(REMEMBER_KEY) ?? ''; } catch { return ''; }
  });
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => {
    try { return Boolean(localStorage.getItem(REMEMBER_KEY)); } catch { return false; }
  });
  const [showPw, setShowPw] = useState(false);

  // Sign up fields
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Gurugram');
  const [confirmPw, setConfirmPw] = useState('');
  const [diet, setDiet] = useState<DietChoice>('vegetarian');

  // Forgot password fields
  const [resetSent, setResetSent] = useState(false);

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [waking, setWaking] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  const pwInputRef = useRef<HTMLInputElement>(null);
  const strength = useMemo(() => passwordStrength(password), [password]);

  const showToast = (message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind, id: Date.now() });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Free hosting puts the API to sleep. Ping it on load and tell the user if it is slow to answer.
  useEffect(() => {
    const t = setTimeout(() => setWaking(true), 2500);
    api.ping().catch(() => {}).finally(() => { clearTimeout(t); setWaking(false); });
    return () => clearTimeout(t);
  }, []);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError('');
    setResetSent(false);
    setShowPw(false);
  }

  function autofillDemo(demoEmail: string) {
    setMode('signin');
    setEmail(demoEmail);
    setError('');
    setResetSent(false);
    showToast(`Filled ${demoEmail}. Enter the demo password from README to sign in.`);
    setTimeout(() => pwInputRef.current?.focus(), 80);
  }

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!isValidEmail(email)) { setError('Please enter a valid email address.'); return; }
    if (!password) { setError('Please enter your password.'); return; }
    unlockSpeech();
    setBusy(true);
    try {
      const r = await api.login(email.trim(), password);
      try {
        if (remember) localStorage.setItem(REMEMBER_KEY, email.trim());
        else localStorage.removeItem(REMEMBER_KEY);
      } catch { /* ignore */ }
      queueWelcomeWish(r.user?.name || email.split('@')[0], false);
      setToken(r.token);
      onDone();
    } catch (err: any) {
      setError(err.message ?? 'Could not sign in');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) { setError('Please enter your full name.'); return; }
    if (!isValidEmail(email)) { setError('Please enter a valid email address.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters long.'); return; }
    if (password !== confirmPw) { setError('Passwords do not match.'); return; }
    if (!city.trim()) { setError('Please enter your city.'); return; }

    const picked = DIET_OPTIONS.find((d) => d.key === diet) ?? DIET_OPTIONS[0];
    unlockSpeech();
    setBusy(true);
    try {
      const r = await api.signup({
        name: fullName.trim(),
        email: email.trim(),
        password,
        city: city.trim(),
        diet: picked.apiDiet,
        allergens: picked.allergens,
        budget: 500,
      });
      queueWelcomeWish(r.user?.name || fullName.trim(), true);
      setToken(r.token);
      onDone();
    } catch (err: any) {
      setError(err.message ?? 'Could not create account');
    } finally {
      setBusy(false);
    }
  }

  function handleForgot(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!isValidEmail(email)) { setError('Please enter a valid email address.'); return; }
    setResetSent(true);
    showToast(`Reset link sent to ${email.trim()} (demo preview).`);
  }

  function openPartnerOnboarding() {
    setPartnerModal(true);
    try { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); } catch { window.scrollTo(0, 0); }
  }

  // Dedicated full-page Partner Onboarding view (hides Sign In & Test accounts completely)
  if (partnerModal) {
    return (
      <div className="pt-fullpage">
        <div className="pt-fullpage-inner">
          <div className="pt-fullpage-top">
            <button type="button" className="fp-back" onClick={() => setPartnerModal(false)}>
              ← Back to Sign In
            </button>
            {onToggleTheme && (
              <button type="button" className="theme-btn" onClick={onToggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
                {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
              </button>
            )}
          </div>

          <header className="fp-hero pt-onboard-hero">
            <span className="fp-kicker">PARTNER ONBOARDING</span>
            <h1>List Your Kitchen / Shop</h1>
            <p>Register your restaurant, cloud kitchen, café, or tiffin service for Admin CRM approval.</p>
          </header>

          <ol className="pt-steps-bar" aria-label="Registration steps">
            <li className="on"><b>1</b><span>Business Details</span></li>
            <li className="on"><b>2</b><span>Location &amp; Delivery</span></li>
            <li className="on"><b>3</b><span>Menu &amp; Safety</span></li>
            <li className="on"><b>4</b><span>Visuals</span></li>
          </ol>

          <div className="fp-card pt-form-card">
            <PartnerOnboardingForm onCancel={() => setPartnerModal(false)} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="lg-shell">
      {toast && (
        <div className={`pf-toast ${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'} aria-live="polite">
          <span className="pf-toast-icon">{toast.kind === 'error' ? '!' : <CheckIcon />}</span>
          <span>{toast.message}</span>
          <button type="button" className="pf-toast-close" onClick={() => setToast(null)} aria-label="Dismiss">&times;</button>
        </div>
      )}

      {/* ---------- Left Pane: Auth Card ---------- */}
      <section className="lg-left">
        <div className="lg-topbar">
          <span className="brand-btn static">
            <img src="/twiggy-logo.png" alt="Twiggy Genie" className="brand-logo-img" />
            <span className="wordmark">twiggy<span className="genie">genie</span></span>
          </span>
          {onToggleTheme && (
            <button type="button" className="theme-btn" onClick={onToggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
              {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
            </button>
          )}
        </div>

        <div className="lg-card-wrap">
          <div className="lg-brand-intro">
            <img src="/twiggy-logo.png" alt="Twiggy Genie logo" className="lg-hero-logo" />
            <p className="lg-lede">
              Tell it what you feel like eating. It finds the dish, checks it against your diet and allergies, and fills your cart.
            </p>
          </div>

          <div className="lg-card" key={mode}>
            {mode !== 'forgot' && (
              <div className="lg-tabs" role="tablist" aria-label="Authentication mode">
                <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => switchMode('signin')}>
                  Sign In
                </button>
                <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => switchMode('signup')}>
                  Create Account
                </button>
              </div>
            )}

            {/* ----- SIGN IN ----- */}
            {mode === 'signin' && (
              <form className="lg-form" onSubmit={handleSignIn} noValidate>
                <label className="lg-field">
                  <span>Email</span>
                  <div className="lg-input-wrap">
                    <MailIcon />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="username"
                      required
                    />
                  </div>
                </label>

                <label className="lg-field">
                  <span>Password</span>
                  <div className="lg-input-wrap">
                    <LockIcon />
                    <input
                      ref={pwInputRef}
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="lg-eye-btn"
                      onClick={() => setShowPw((s) => !s)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                    >
                      <EyeIcon off={showPw} />
                    </button>
                  </div>
                </label>

                <div className="lg-options-row">
                  <label className="lg-remember">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                    <span>Remember me</span>
                  </label>
                  <button type="button" className="link lg-inline-link" onClick={() => switchMode('forgot')}>
                    Forgot password?
                  </button>
                </div>

                {error && <p className="error lg-error" role="alert">{error}</p>}

                <button type="submit" className="pf-primary lg-submit" disabled={busy}>
                  {busy ? 'Signing in…' : 'Sign in'}
                </button>

                {waking && <p className="hint lg-center">The server is waking up. The first request can take up to a minute.</p>}

                <p className="lg-switch-line">
                  New to Twiggy Genie?{' '}
                  <button type="button" className="link lg-inline-link" onClick={() => switchMode('signup')}>
                    Create an account
                  </button>
                </p>
                <p className="lg-switch-line lg-partner-line">
                  Own a kitchen, café or tiffin?{' '}
                  <button type="button" className="link lg-inline-link" onClick={openPartnerOnboarding}>
                    List Your Kitchen / Shop →
                  </button>
                </p>
              </form>
            )}

            {/* ----- CREATE ACCOUNT ----- */}
            {mode === 'signup' && (
              <form className="lg-form" onSubmit={handleSignUp} noValidate>
                <label className="lg-field">
                  <span>Full Name</span>
                  <div className="lg-input-wrap">
                    <UserIcon />
                    <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Priya Sharma" autoComplete="name" required />
                  </div>
                </label>

                <div className="lg-row-2">
                  <label className="lg-field">
                    <span>Email</span>
                    <div className="lg-input-wrap">
                      <MailIcon />
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
                    </div>
                  </label>
                  <label className="lg-field">
                    <span>City</span>
                    <div className="lg-input-wrap">
                      <MapPinIcon />
                      <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Gurugram" required />
                    </div>
                  </label>
                </div>

                <label className="lg-field">
                  <span>Password</span>
                  <div className="lg-input-wrap">
                    <LockIcon />
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      required
                    />
                    <button type="button" className="lg-eye-btn" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                      <EyeIcon off={showPw} />
                    </button>
                  </div>
                  {password && (
                    <div className="lg-strength">
                      <div className="lg-strength-bars">
                        {[1, 2, 3, 4].map((n) => (
                          <i key={n} className={n <= strength.score ? `on s${strength.score}` : ''} />
                        ))}
                      </div>
                      <span>{strength.label}</span>
                    </div>
                  )}
                </label>

                <label className="lg-field">
                  <span>Confirm Password</span>
                  <div className="lg-input-wrap">
                    <LockIcon />
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </label>

                <div className="lg-field">
                  <span>Quick diet preference <em className="hint">(optional)</em></span>
                  <div className="lg-diet-grid" role="group" aria-label="Diet preference">
                    {DIET_OPTIONS.map((opt) => (
                      <button
                        type="button"
                        key={opt.key}
                        className={`lg-diet-pill ${diet === opt.key ? 'on' : ''}`}
                        onClick={() => setDiet(opt.key)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {error && <p className="error lg-error" role="alert">{error}</p>}

                <button type="submit" className="pf-primary lg-submit" disabled={busy}>
                  {busy ? 'Creating account…' : 'Create Account'}
                </button>

                <p className="lg-switch-line">
                  Already have an account?{' '}
                  <button type="button" className="link lg-inline-link" onClick={() => switchMode('signin')}>
                    Sign in
                  </button>
                </p>
              </form>
            )}

            {/* ----- FORGOT PASSWORD ----- */}
            {mode === 'forgot' && (
              <div className="lg-form">
                <div className="lg-forgot-head">
                  <h2>Reset your password</h2>
                  <p className="hint">Enter your registered email and we&apos;ll send you a reset link.</p>
                </div>

                {resetSent ? (
                  <div className="lg-reset-ok" role="status">
                    <span className="lg-reset-icon"><CheckIcon /></span>
                    <div>
                      <strong>Reset link sent!</strong>
                      <p className="hint">Check <strong>{email}</strong> for instructions to reset your password (demo preview).</p>
                    </div>
                  </div>
                ) : (
                  <form className="lg-form" onSubmit={handleForgot} noValidate>
                    <label className="lg-field">
                      <span>Email</span>
                      <div className="lg-input-wrap">
                        <MailIcon />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          autoComplete="email"
                          required
                        />
                      </div>
                    </label>

                    {error && <p className="error lg-error" role="alert">{error}</p>}

                    <button type="submit" className="pf-primary lg-submit">
                      Send Reset Link
                    </button>
                  </form>
                )}

                <p className="lg-switch-line">
                  <button type="button" className="link lg-inline-link" onClick={() => switchMode('signin')}>
                    ← Back to Sign in
                  </button>
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ---------- Right Pane: Upgraded Test Accounts Panel ---------- */}
      <aside className="lg-right" aria-label="Test accounts">
        <div className="lg-demo-inner">
          <div className="lg-demo-head">
            <span className="lg-demo-badge">Quick Demo</span>
            <h2>Test accounts</h2>
            <p>Click any profile below to autofill its email and explore personalized diet &amp; allergy safety rules.</p>
          </div>

          <ul className="lg-demo-list">
            {DEMO.map((d) => (
              <li key={d.email}>
                <button type="button" className="lg-demo-card" onClick={() => autofillDemo(d.email)}>
                  <span className="lg-demo-avatar" aria-hidden="true">{d.initials}</span>
                  <span className="lg-demo-body">
                    <strong>{d.email}</strong>
                    <span className="lg-demo-tags">{d.tags}</span>
                  </span>
                  <span className="lg-demo-hint">Click to autofill →</span>
                </button>
              </li>
            ))}
          </ul>

          <p className="lg-demo-note">The password is in the README.</p>
        </div>
      </aside>
    </div>
  );
}
