import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { api, type Address, type Profile as ProfileData } from '../api';
import { getPreferredVoiceName, getVoiceMuted, listSweetVoices, setPreferredVoiceName, setVoiceMuted, speakText, TEST_FUNNY_EVENT, VOICE_MUTE_EVENT, welcomeMessage } from '../voiceAdvisor';
import Footer from './Footer';
import type { FooterSlug } from './FooterPage';

const KNOWN_ALLERGENS = ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish', 'fish', 'sesame'];

const DIET_LABELS: Record<string, string> = {
  veg: 'Vegetarian',
  jain: 'Jain',
  eggetarian: 'Eggetarian',
  nonveg: 'Non-vegetarian',
};

const BUDGET_MIN = 200;
const BUDGET_MAX = 2000;
const DEFAULT_SLIDER_BUDGET = 500;

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'TG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarStorageKey(email?: string) {
  return `twiggy_avatar_${email || 'default'}`;
}

function readAvatar(email?: string) {
  try {
    return localStorage.getItem(avatarStorageKey(email)) ?? '';
  } catch {
    return '';
  }
}

type ToastState = { kind: 'success' | 'error'; message: string; id: number } | null;

// Crisp inline icons (no external icon library needed).
const UtensilsIcon = () => (
  <svg className="pf-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
    <path d="M7 2v20" />
    <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
  </svg>
);
const AlertIcon = () => (
  <svg className="pf-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </svg>
);
const WalletIcon = () => (
  <svg className="pf-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
    <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
    <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
  </svg>
);
const MapPinIcon = () => (
  <svg className="pf-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);
const CameraIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
    <circle cx="12" cy="13" r="3" />
  </svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const EditIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
  </svg>
);

export default function Profile({
  profile,
  onSaved,
  onNavigate,
  onOpenPage,
  onSelectCity,
}: {
  profile: ProfileData | null;
  onSaved: (profile: ProfileData) => void;
  onNavigate?: (tab: 'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart') => void;
  onOpenPage?: (slug: FooterSlug) => void;
  onSelectCity?: (city: string) => void;
}) {
  const [diet, setDiet] = useState(profile?.diet ?? (profile?.vegetarian ? 'veg' : 'nonveg'));
  const [allergens, setAllergens] = useState<string[]>(profile?.excludedAllergens ?? []);
  const [allergenInput, setAllergenInput] = useState('');
  const [budget, setBudget] = useState(profile?.budget != null ? String(profile.budget) : String(DEFAULT_SLIDER_BUDGET));
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [address, setAddress] = useState({ id: undefined as number | undefined, line: '', city: profile?.city ?? '', is_default: true });
  const [avatarUrl, setAvatarUrl] = useState(() => readAvatar(profile?.email));
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastState>(null);
  const [voiceMuted, setVoiceMutedState] = useState(() => getVoiceMuted());
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => listSweetVoices());
  const [chosenVoice, setChosenVoice] = useState(() => getPreferredVoiceName());

  useEffect(() => {
    const sync = () => setVoiceMutedState(getVoiceMuted());
    const loadV = () => setVoices(listSweetVoices());
    loadV();
    window.addEventListener(VOICE_MUTE_EVENT, sync);
    window.speechSynthesis?.addEventListener?.('voiceschanged', loadV);
    return () => {
      window.removeEventListener(VOICE_MUTE_EVENT, sync);
      window.speechSynthesis?.removeEventListener?.('voiceschanged', loadV);
    };
  }, []);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dietSelectRef = useRef<HTMLSelectElement | null>(null);
  const prefsCardRef = useRef<HTMLFormElement | null>(null);

  const showToast = (message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind, id: Date.now() });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Keep form synced if profile finishes loading after mount.
  useEffect(() => {
    if (!profile) return;
    setDiet(profile.diet ?? (profile.vegetarian ? 'veg' : 'nonveg'));
    setAllergens(profile.excludedAllergens ?? []);
    if (profile.budget != null) setBudget(String(profile.budget));
    setAvatarUrl(readAvatar(profile.email));
    setAddress((a) => (a.city ? a : { ...a, city: profile.city }));
  }, [profile]);

  useEffect(() => {
    api.addresses()
      .then((rows) => {
        setAddresses(rows);
        const def = rows.find((r) => r.is_default) ?? rows[0];
        if (def) setAddress({ id: def.id, line: def.line, city: def.city, is_default: def.is_default });
      })
      .catch((e) => setError(e.message ?? 'Could not load address'))
      .finally(() => setLoading(false));
  }, []);

  const suggestions = useMemo(
    () => KNOWN_ALLERGENS.filter((a) => !allergens.includes(a)),
    [allergens],
  );

  const numericBudget = budget === '' ? DEFAULT_SLIDER_BUDGET : Number(budget);
  const sliderValue = Number.isFinite(numericBudget)
    ? Math.min(BUDGET_MAX, Math.max(BUDGET_MIN, numericBudget))
    : DEFAULT_SLIDER_BUDGET;
  const sliderPct = ((sliderValue - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN)) * 100;

  function addAllergen(raw: string) {
    const cleaned = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!cleaned.length) return;
    setAllergens((prev) => Array.from(new Set([...prev, ...cleaned])));
    setAllergenInput('');
  }

  function removeAllergen(name: string) {
    setAllergens((prev) => prev.filter((item) => item !== name));
  }

  function onAllergenKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addAllergen(allergenInput);
    } else if (e.key === 'Backspace' && !allergenInput && allergens.length) {
      setAllergens((prev) => prev.slice(0, -1));
    }
  }

  function handleAvatarChange(file?: File) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Image is too large (max 2 MB).', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setAvatarUrl(dataUrl);
      try {
        localStorage.setItem(avatarStorageKey(profile?.email), dataUrl);
        showToast('Profile photo updated.');
      } catch {
        showToast('Photo updated for this session (storage full).', 'success');
      }
    };
    reader.onerror = () => showToast('Could not read the selected image.', 'error');
    reader.readAsDataURL(file);
  }

  function removeAvatar() {
    setAvatarUrl('');
    try { localStorage.removeItem(avatarStorageKey(profile?.email)); } catch { /* ignore */ }
    if (fileInputRef.current) fileInputRef.current.value = '';
    showToast('Profile photo removed.');
  }

  function focusPreferences() {
    prefsCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => dietSelectRef.current?.focus(), 250);
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    setError('');
    try {
      const pending = allergenInput.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      const nextList = Array.from(new Set([...allergens, ...pending]));
      if (pending.length) {
        setAllergens(nextList);
        setAllergenInput('');
      }
      const removed = (profile?.excludedAllergens ?? []).filter((item) => !nextList.includes(item));
      const updated = await api.updatePreferences({
        vegetarian: diet === 'veg' || diet === 'jain',
        diet,
        budget: budget.trim() ? Number(budget) : null,
        add_allergens: nextList,
        remove_allergens: removed,
      });
      onSaved(updated);
      showToast('Preferences saved.');
    } catch (e: any) {
      const msg = e.message ?? 'Could not save profile';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSavingPrefs(false);
    }
  }

  async function saveAddress(e: FormEvent) {
    e.preventDefault();
    setSavingAddress(true);
    setError('');
    try {
      const savedAddress = await api.saveAddress(address);
      setAddresses((rows) => (address.id ? rows.map((r) => (r.id === savedAddress.id ? savedAddress : r)) : [...rows, savedAddress]));
      setAddress({ id: savedAddress.id, line: savedAddress.line, city: savedAddress.city, is_default: savedAddress.is_default });
      showToast('Address saved.');
    } catch (e: any) {
      const msg = e.message ?? 'Could not save address';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSavingAddress(false);
    }
  }

  if (loading) return <section className="contentpane"><p className="hint">Loading profile...</p></section>;

  const displayName = profile?.name ?? 'Guest User';
  const displayCity = address.city || profile?.city || 'Not set';
  const activeDietKey = profile?.diet ?? (profile?.vegetarian ? 'veg' : 'nonveg');
  const activeDietLabel = DIET_LABELS[activeDietKey] ?? activeDietKey;
  const activeBudget = profile?.budget != null ? `₹${profile.budget}` : 'Not set';

  return (
    <section className="contentpane pf-page page-with-footer">
      {toast && (
        <div className={`pf-toast ${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'} aria-live="polite">
          <span className="pf-toast-icon">{toast.kind === 'error' ? <AlertIcon /> : <CheckIcon />}</span>
          <span>{toast.message}</span>
          <button type="button" className="pf-toast-close" onClick={() => setToast(null)} aria-label="Dismiss notification">&times;</button>
        </div>
      )}

      <div className="pf-shell">
        {/* ---------- 1. Profile Header Card ---------- */}
        <article className="pf-card pf-hero">
          <div className="pf-banner" aria-hidden="true" />
          <div className="pf-hero-body">
            <div className="pf-avatar-wrap">
              <div className="pf-avatar">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={`${displayName} profile photo`} />
                ) : (
                  <span className="pf-initials" aria-hidden="true">{getInitials(displayName)}</span>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="pf-file-hidden"
                aria-label="Upload profile photo"
                onChange={(e) => handleAvatarChange(e.target.files?.[0])}
              />
              <button
                type="button"
                className="pf-cam-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Upload or change profile photo"
                aria-label="Change profile photo"
              >
                <CameraIcon />
              </button>
            </div>

            <div className="pf-identity">
              <div className="pf-name-row">
                <h1>{displayName}</h1>
                <button type="button" className="pf-edit-badge" onClick={focusPreferences}>
                  <EditIcon />
                  <span>Edit Profile</span>
                </button>
              </div>
              <div className="pf-meta-row">
                <span className="pf-meta-item"><MapPinIcon /> {profile?.city ?? displayCity}</span>
                {profile?.email && <span className="pf-meta-sep">·</span>}
                {profile?.email && <span className="pf-meta-email">{profile.email}</span>}
              </div>
              {avatarUrl && (
                <button type="button" className="link pf-remove-photo" onClick={removeAvatar}>Remove photo</button>
              )}
            </div>
          </div>
        </article>

        {error && <p className="error pf-error" role="alert">{error}</p>}

        {/* ---------- 2. Two-Column Layout ---------- */}
        <div className="pf-grid">
          {/* Left Column: Summary Card */}
          <aside className="pf-card pf-summary" aria-label="Saved preferences summary">
            <div className="pf-card-head">
              <h2>Saved Preferences</h2>
              <p className="hint">Active rules applied to every search and chat order.</p>
            </div>

            <dl className="pf-stats">
              <div className="pf-stat">
                <dt><UtensilsIcon /> Diet</dt>
                <dd><span className="pf-pill pf-pill-diet">{activeDietLabel}</span></dd>
              </div>
              <div className="pf-stat">
                <dt><WalletIcon /> Budget per order</dt>
                <dd className="pf-stat-value">{activeBudget}</dd>
              </div>
              <div className="pf-stat">
                <dt><MapPinIcon /> Active City</dt>
                <dd className="pf-stat-value">{profile?.city ?? displayCity}</dd>
              </div>
              <div className="pf-stat pf-stat-stack">
                <dt><AlertIcon /> Allergens avoided</dt>
                <dd>
                  {profile?.excludedAllergens.length ? (
                    <div className="pf-summary-chips">
                      {profile.excludedAllergens.map((item) => (
                        <span key={item} className="pf-mini-chip">{item}</span>
                      ))}
                    </div>
                  ) : (
                    <span className="hint">None</span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="pf-summary-note">
              Saved addresses: <strong>{addresses.length}</strong>
              {address.is_default && address.line ? ` · Default set in ${address.city}` : ''}
            </div>
          </aside>

          {/* Right Column: Forms */}
          <div className="pf-forms-col">
            <form ref={prefsCardRef} className="pf-card pf-form-card" onSubmit={saveProfile}>
              <div className="pf-card-head">
                <h2>Food Preferences</h2>
                <p className="hint">Customize your diet, allergen filters, and typical order budget.</p>
              </div>

              <label className="pf-field">
                <span className="pf-label"><UtensilsIcon /> Diet</span>
                <select ref={dietSelectRef} value={diet} onChange={(e) => setDiet(e.target.value)}>
                  <option value="veg">Vegetarian</option>
                  <option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="nonveg">Non-vegetarian</option>
                </select>
              </label>

              <div className="pf-field">
                <span className="pf-label"><AlertIcon /> Allergens</span>
                <div className="pf-chip-box">
                  {allergens.map((item) => (
                    <span key={item} className="pf-chip">
                      <span>{item}</span>
                      <button
                        type="button"
                        className="pf-chip-x"
                        onClick={() => removeAllergen(item)}
                        aria-label={`Remove allergen ${item}`}
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={allergenInput}
                    onChange={(e) => setAllergenInput(e.target.value)}
                    onKeyDown={onAllergenKeyDown}
                    placeholder={allergens.length ? 'Add allergen...' : 'Type allergen (e.g. peanut) & press Enter'}
                    aria-label="Add allergen tag"
                  />
                  {allergenInput.trim() && (
                    <button type="button" className="pf-chip-add-btn" onClick={() => addAllergen(allergenInput)}>Add</button>
                  )}
                </div>
                {suggestions.length > 0 && (
                  <div className="pf-suggest-row" aria-label="Quick add allergens">
                    <span className="pf-suggest-label">Quick add:</span>
                    {suggestions.map((name) => (
                      <button type="button" key={name} className="pf-suggest-chip" onClick={() => addAllergen(name)}>
                        + {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="pf-field">
                <div className="pf-label-row">
                  <span className="pf-label"><WalletIcon /> Budget per order</span>
                  <div className="pf-budget-input-wrap">
                    <span className="pf-rupee" aria-hidden="true">₹</span>
                    <input
                      type="number"
                      min="1"
                      max="100000"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder="500"
                      aria-label="Budget per order in rupees"
                    />
                  </div>
                </div>
                <input
                  type="range"
                  className="pf-slider"
                  min={BUDGET_MIN}
                  max={BUDGET_MAX}
                  step="50"
                  value={sliderValue}
                  onChange={(e) => setBudget(e.target.value)}
                  aria-label="Budget slider"
                  style={{ '--slider-pct': `${sliderPct}%` } as React.CSSProperties}
                />
                <div className="pf-slider-scale" aria-hidden="true">
                  <span>₹{BUDGET_MIN}</span>
                  <span>₹1100</span>
                  <span>₹{BUDGET_MAX}</span>
                </div>
              </div>

              <div className="pf-actions">
                <button className="pf-primary" disabled={savingPrefs}>
                  {savingPrefs ? 'Saving...' : 'Save Preferences'}
                </button>
              </div>
            </form>

            <form className="pf-card pf-form-card" onSubmit={saveAddress}>
              <div className="pf-card-head">
                <h2>Delivery Address</h2>
                <p className="hint">Used for accurate delivery time estimates and checkout.</p>
              </div>

              <label className="pf-field">
                <span className="pf-label"><MapPinIcon /> Address line</span>
                <input
                  minLength={8}
                  value={address.line}
                  onChange={(e) => setAddress((a) => ({ ...a, line: e.target.value }))}
                  placeholder="House/Flat no., Street, Sector"
                />
              </label>

              <label className="pf-field">
                <span className="pf-label"><MapPinIcon /> City</span>
                <input
                  minLength={2}
                  value={address.city}
                  onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))}
                  placeholder="e.g. Gurugram"
                />
              </label>

              <label className="pf-checkbox">
                <input
                  type="checkbox"
                  checked={address.is_default}
                  onChange={(e) => setAddress((a) => ({ ...a, is_default: e.target.checked }))}
                />
                <span>Set as default delivery address</span>
              </label>

              <div className="pf-actions">
                <button className="pf-primary" disabled={savingAddress}>
                  {savingAddress ? 'Saving...' : 'Save Address'}
                </button>
              </div>
            </form>

            <div className="pf-card pf-form-card">
              <div className="pf-card-head">
                <h2>AI Voice Advisor &amp; Funny Alerts</h2>
                <p className="hint">Spoken Hinglish greetings, live ETA updates, and mouth-watering hunger reminders every 5 minutes.</p>
              </div>
              <label className="pf-checkbox">
                <input
                  type="checkbox"
                  checked={!voiceMuted}
                  onChange={(e) => {
                    const nextMuted = !e.target.checked;
                    setVoiceMuted(nextMuted);
                    setVoiceMutedState(nextMuted);
                    showToast(nextMuted ? 'Voice Advisor muted.' : 'Voice Advisor enabled!');
                  }}
                />
                <span><strong>Enable Voice Advisor</strong> (Indian English / Hindi speech)</span>
              </label>
              <label className="pf-field">
                <span className="pf-label">Voice Style (Auto-picks sweetest Indian voice)</span>
                <select
                  value={chosenVoice}
                  onChange={(e) => {
                    const name = e.target.value;
                    setChosenVoice(name);
                    setPreferredVoiceName(name);
                    speakText('Hi! Main hoon Twiggy Genie. Kya khaane ka mood hai aaj?', { force: true });
                  }}
                >
                  <option value="">✨ Auto — Sweetest Available ({voices[0]?.name ?? 'Default'})</option>
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                  ))}
                </select>
              </label>
              <div className="pf-actions pf-voice-btns">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => window.dispatchEvent(new Event(TEST_FUNNY_EVENT))}
                >
                  🔔 Test Funny Notification
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => speakText(welcomeMessage(profile?.name ?? 'Friend', false), { force: true })}
                >
                  🔊 Test Voice Greeting
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer onSelectCity={(c) => onSelectCity ? onSelectCity(c) : onNavigate?.('restaurants')} onNavigate={onNavigate} onOpenPage={onOpenPage} />
    </section>
  );
}
