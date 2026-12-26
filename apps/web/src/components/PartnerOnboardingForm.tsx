import { useState, type FormEvent } from 'react';
import {
  coordsForCity,
  submitPartnerApplication,
  type PartnerApplication,
  type PartnerType,
} from '../partnerStore';

const PARTNER_TYPES: PartnerType[] = ['Restaurant', 'Cloud Kitchen', 'Tiffin Service', 'Bakery / Cafe'];
const CUISINE_OPTIONS = [
  'North Indian',
  'South Indian',
  'Thali',
  'Biryani',
  'Chinese',
  'Rolls',
  'Pizza',
  'Bakery',
  'Sweets',
  'Home Style',
  'Street Food',
  'Cafe',
];

export default function PartnerOnboardingForm({
  onSubmitted,
  onCancel,
  compact = false,
}: {
  onSubmitted?: (app: PartnerApplication) => void;
  onCancel?: () => void;
  compact?: boolean;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<PartnerType>('Cloud Kitchen');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [city, setCity] = useState('Gurugram');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [radiusKm, setRadiusKm] = useState('6');
  const [etaMin, setEtaMin] = useState('28');
  const [locBusy, setLocBusy] = useState(false);

  const [cuisines, setCuisines] = useState<string[]>(['North Indian']);
  const [pureVeg, setPureVeg] = useState(true);
  const [allergenInfo, setAllergenInfo] = useState('Nut-free kitchen, dairy options labeled');
  const [fssai, setFssai] = useState('');

  const [dishName, setDishName] = useState('');
  const [dishPrice, setDishPrice] = useState('199');
  const [dishVeg, setDishVeg] = useState(true);
  const [dishDesc, setDishDesc] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imgError, setImgError] = useState(false);

  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<PartnerApplication | null>(null);

  function toggleCuisine(c: string) {
    setCuisines((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  function handleUseLocation() {
    setError('');
    if (!navigator.geolocation) {
      const [fLat, fLng] = coordsForCity(city);
      setLat(String(fLat.toFixed(4)));
      setLng(String(fLng.toFixed(4)));
      return;
    }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(4));
        setLng(pos.coords.longitude.toFixed(4));
        setLocBusy(false);
      },
      () => {
        const [fLat, fLng] = coordsForCity(city);
        setLat(fLat.toFixed(4));
        setLng(fLng.toFixed(4));
        setLocBusy(false);
      },
      { timeout: 6000 },
    );
  }

  function handleAutoCoords() {
    const [fLat, fLng] = coordsForCity(city);
    setLat(fLat.toFixed(4));
    setLng(fLng.toFixed(4));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Please enter your business name.');
    if (!ownerName.trim()) return setError('Please enter the owner name.');
    if (phone.replace(/\D/g, '').length < 10) return setError('Please enter a valid 10-digit phone number.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Please enter a valid email address.');
    if (!city.trim() || !address.trim()) return setError('Please provide your city and full address.');
    if (!cuisines.length) return setError('Please select at least one cuisine.');
    if (!dishName.trim()) return setError('Please add at least one sample starting menu item.');

    const parsedLat = lat.trim() !== '' && Number.isFinite(Number(lat)) ? Number(lat) : null;
    const parsedLng = lng.trim() !== '' && Number.isFinite(Number(lng)) ? Number(lng) : null;

    const app = submitPartnerApplication({
      name,
      type,
      ownerName,
      phone,
      email,
      city,
      address,
      lat: parsedLat,
      lng: parsedLng,
      radiusKm: Number(radiusKm) || 6,
      etaMin: Number(etaMin) || 28,
      cuisines,
      pureVeg,
      allergenInfo,
      fssai,
      imageUrl,
      sampleItem: {
        name: dishName,
        priceRupees: Number(dishPrice) || 199,
        isVeg: pureVeg ? true : dishVeg,
        description: dishDesc,
      },
    });
    setSubmitted(app);
    onSubmitted?.(app);
  }

  if (submitted) {
    return (
      <div className="po-success-card fp-card" role="status">
        <span className="po-success-badge">Application Submitted</span>
        <h2>{submitted.name} is in the review queue!</h2>
        <p className="hint">
          Application ID: <strong>{submitted.id}</strong> · Status: <strong>{submitted.status}</strong>
        </p>
        <p className="po-success-note">
          Our Admin team will review and approve your kitchen shortly. Once approved in the Admin CRM, your shop and menu will automatically appear in the live Restaurants list and Map.
        </p>
        <div className="po-success-meta">
          <span>📍 {submitted.city}</span>
          <span>🍽 {submitted.type}</span>
          <span>⏱ {submitted.etaMin} mins ETA</span>
        </div>
        <div className="po-success-actions">
          <button
            type="button"
            className="pf-primary"
            onClick={() => {
              setSubmitted(null);
              setName('');
              setDishName('');
              setAddress('');
            }}
          >
            Register Another Kitchen
          </button>
          {onCancel && (
            <button type="button" className="secondary-btn" onClick={onCancel}>
              Done
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form className={`pt-form ${compact ? 'pt-compact' : ''}`} onSubmit={handleSubmit} noValidate>
      {/* 1. Business Details */}
      <fieldset className="pt-section">
        <legend>1. Business Details</legend>
        <div className="pt-grid-2">
          <label>
            Business Name *
            <input className="fp-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ghar Ka Zaika Kitchen" required />
          </label>
          <label>
            Business Type *
            <select className="fp-input" value={type} onChange={(e) => setType(e.target.value as PartnerType)}>
              {PARTNER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="pt-grid-3">
          <label>
            Owner Name *
            <input className="fp-input" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Full name" required />
          </label>
          <label>
            Phone Number *
            <input className="fp-input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" required />
          </label>
          <label>
            Email *
            <input className="fp-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@kitchen.in" required />
          </label>
        </div>
      </fieldset>

      {/* 2. Location & Delivery */}
      <fieldset className="pt-section">
        <legend>2. Location &amp; Delivery</legend>
        <div className="pt-grid-2">
          <label>
            City *
            <input className="fp-input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Lucknow, Gurugram, Delhi..." required />
          </label>
          <label>
            Full Address *
            <input className="fp-input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Shop / Plot no., Street, Landmark" required />
          </label>
        </div>
        <div className="pt-grid-4">
          <label>
            Latitude
            <input className="fp-input" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="26.8467" />
          </label>
          <label>
            Longitude
            <input className="fp-input" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="80.9462" />
          </label>
          <label>
            Delivery Radius (km)
            <input className="fp-input" type="number" min={1} max={30} value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} />
          </label>
          <label>
            Avg ETA (mins)
            <input className="fp-input" type="number" min={10} max={90} value={etaMin} onChange={(e) => setEtaMin(e.target.value)} />
          </label>
        </div>
        <div className="pt-loc-btns">
          <button type="button" className="secondary-btn" onClick={handleUseLocation} disabled={locBusy}>
            {locBusy ? 'Detecting…' : '📍 Use Current Location'}
          </button>
          <button type="button" className="secondary-btn" onClick={handleAutoCoords}>
            Auto-fill from City
          </button>
        </div>
      </fieldset>

      {/* 3. Menu & Safety */}
      <fieldset className="pt-section">
        <legend>3. Menu &amp; Safety</legend>
        <div className="pt-cuisine-block">
          <span className="pt-label">Cuisines * (select one or more)</span>
          <div className="pt-cuisine-chips">
            {CUISINE_OPTIONS.map((c) => {
              const on = cuisines.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  className={`cr-pill ${on ? 'on' : ''}`}
                  onClick={() => toggleCuisine(c)}
                >
                  {on ? '✓ ' : ''}{c}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-grid-2">
          <label className="pt-toggle-row">
            <input type="checkbox" checked={pureVeg} onChange={(e) => { setPureVeg(e.target.checked); if (e.target.checked) setDishVeg(true); }} />
            <span><strong>Pure Veg Kitchen</strong> (unchecked = Veg &amp; Non-Veg)</span>
          </label>
          <label>
            FSSAI License Number (optional / demo)
            <input className="fp-input" value={fssai} onChange={(e) => setFssai(e.target.value)} placeholder="e.g. 22726012000451" />
          </label>
        </div>

        <label>
          Allergens &amp; Safety Disclosure
          <input className="fp-input" value={allergenInfo} onChange={(e) => setAllergenInfo(e.target.value)} placeholder="e.g. Nut-free kitchen, dairy clearly labeled" />
        </label>

        <div className="pt-dish-box">
          <strong>Sample Starting Menu Item *</strong>
          <div className="pt-grid-3">
            <label>
              Dish Name *
              <input className="fp-input" value={dishName} onChange={(e) => setDishName(e.target.value)} placeholder="e.g. Ghar-Style Veg Thali" required />
            </label>
            <label>
              Price (₹) *
              <input className="fp-input" type="number" min={10} value={dishPrice} onChange={(e) => setDishPrice(e.target.value)} required />
            </label>
            <label className="pt-toggle-row pt-inline-veg">
              <input type="checkbox" checked={pureVeg ? true : dishVeg} disabled={pureVeg} onChange={(e) => setDishVeg(e.target.checked)} />
              <span>{pureVeg || dishVeg ? 'Veg dish' : 'Non-Veg dish'}</span>
            </label>
          </div>
          <label>
            Short Description
            <textarea className="fp-input" rows={2} value={dishDesc} onChange={(e) => setDishDesc(e.target.value)} placeholder="Key ingredients, portion size, or serving note..." />
          </label>
        </div>
      </fieldset>

      {/* 4. Visuals */}
      <fieldset className="pt-section">
        <legend>4. Visuals (Optional)</legend>
        <div className="pt-visual-row">
          <label className="pt-flex-1">
            Logo / Banner Image URL
            <input
              className="fp-input"
              value={imageUrl}
              onChange={(e) => { setImageUrl(e.target.value); setImgError(false); }}
              placeholder="https://... (leave blank for clean default preview)"
            />
          </label>
          <div className="pt-preview-box">
            {imageUrl.trim() && !imgError ? (
              <img src={imageUrl} alt="Preview" onError={() => setImgError(true)} />
            ) : (
              <span>{name ? name.slice(0, 2).toUpperCase() : 'TG'}</span>
            )}
          </div>
        </div>
      </fieldset>

      {error && <p className="pf-error" role="alert">{error}</p>}

      <div className="pt-submit-row">
        {onCancel && (
          <button type="button" className="secondary-btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="pf-primary pt-submit-btn">
          Submit Partner Application →
        </button>
      </div>
    </form>
  );
}
