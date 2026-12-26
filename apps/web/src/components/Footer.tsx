import { useState } from 'react';
import type { FooterSlug } from './FooterPage';

const CITY_GROUPS: Record<string, string[]> = {
  'Uttar Pradesh': ['Agra', 'Azamgarh', 'Bijnor', 'Etawah', 'Ghazipur', 'Hardoi', 'Jaswantnagar', 'Jaunpur', 'Kanpur Nagar', 'Lucknow', 'Noida', 'Prayagraj', 'Sitapur'],
  'Delhi & Haryana': ['Delhi', 'Gurugram'],
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Nashik'],
  'Other Major Cities': ['Bengaluru', 'Hyderabad', 'Jaipur', 'Indore', 'Surat', 'Vadodara', 'Raipur'],
};

const FEATURED_CITIES = ['Gurugram', 'Delhi', 'Lucknow', 'Agra', 'Kanpur Nagar', 'Prayagraj'];

export default function Footer({
  onSelectCity,
  onNavigate,
  onOpenPage,
  onOpenAdmin,
}: {
  onSelectCity?: (city: string) => void;
  onNavigate?: (tab: 'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart') => void;
  onOpenPage?: (slug: FooterSlug) => void;
  onOpenAdmin?: () => void;
}) {
  const [citiesOpen, setCitiesOpen] = useState(false);

  const open = (slug: FooterSlug, fallback?: () => void) => {
    if (onOpenPage) onOpenPage(slug);
    else fallback?.();
  };

  return (
    <footer className="tg-footer" aria-label="Twiggy Genie footer">
      <div className="tg-footer-inner">
        <div className="tg-footer-grid">
          {/* Column 1: Brand */}
          <div className="tg-fcol tg-fbrand">
            <div className="tg-flogo">
              <img src="/twiggy-logo.png" alt="Twiggy Genie" className="tg-footer-logo-img" />
              <span className="wordmark">twiggy<span className="genie">genie</span></span>
            </div>
            <p className="tg-fcopy">© 2026 Twiggy Genie</p>
            <p className="tg-fnote">AI-powered food ordering with real-time diet &amp; allergy safety checks across India.</p>
          </div>

          {/* Column 2: Company */}
          <div className="tg-fcol">
            <h3>Company</h3>
            <ul>
              <li><button type="button" onClick={() => open('about', () => onNavigate?.('chat'))}>About Us</button></li>
              <li><button type="button" onClick={() => open('pro', () => onNavigate?.('restaurants'))}>Twiggy Genie Pro</button></li>
              <li><button type="button" onClick={() => open('careers', () => onNavigate?.('restaurants'))}>Careers</button></li>
              <li><button type="button" onClick={() => open('team', () => onNavigate?.('chat'))}>Team</button></li>
              <li><button type="button" onClick={() => open('partner-offers', () => onNavigate?.('cart'))}>Partner Offers</button></li>
              <li>
                <button
                  type="button"
                  className="tg-admin-link"
                  onClick={() => {
                    if (onOpenAdmin) onOpenAdmin();
                    else { window.location.hash = '#/admin'; }
                  }}
                >
                  Admin CRM
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Contact us & Legal */}
          <div className="tg-fcol">
            <h3>Contact us</h3>
            <ul>
              <li><button type="button" onClick={() => open('help', () => onNavigate?.('chat'))}>Help &amp; Support</button></li>
              <li><button type="button" onClick={() => open('partner', () => onNavigate?.('restaurants'))}>Partner With Us</button></li>
              <li><button type="button" onClick={() => open('ride', () => onNavigate?.('map'))}>Ride With Us</button></li>
            </ul>
            <h3 className="tg-fsub">Legal</h3>
            <ul>
              <li><button type="button" onClick={() => open('terms', () => onNavigate?.('profile'))}>Terms &amp; Conditions</button></li>
              <li><button type="button" onClick={() => open('cookies', () => onNavigate?.('profile'))}>Cookie Policy</button></li>
              <li><button type="button" onClick={() => open('privacy', () => onNavigate?.('profile'))}>Privacy Policy</button></li>
            </ul>
          </div>

          {/* Column 4: Available in */}
          <div className="tg-fcol">
            <h3>Available in</h3>
            <ul>
              {FEATURED_CITIES.map((city) => (
                <li key={city}>
                  <button type="button" onClick={() => onSelectCity?.(city)}>{city}</button>
                </li>
              ))}
            </ul>
            <div className="tg-cities-wrap">
              <button type="button" className="tg-cities-btn" aria-expanded={citiesOpen} onClick={() => setCitiesOpen((o) => !o)}>
                <span>340+ cities</span>
                <span>{citiesOpen ? '▴' : '▾'}</span>
              </button>
              {citiesOpen && (
                <div className="tg-cities-menu">
                  {Object.entries(CITY_GROUPS).map(([group, list]) => (
                    <div key={group}>
                      <strong>{group}</strong>
                      <div className="tg-cities-chips">
                        {list.map((c) => (
                          <button type="button" key={c} onClick={() => { onSelectCity?.(c); setCitiesOpen(false); }}>
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Column 5: Explore & Social Links */}
          <div className="tg-fcol">
            <h3>Explore</h3>
            <ul>
              <li><button type="button" onClick={() => open('explore', () => onNavigate?.('chat'))}>Explore With Genie</button></li>
              <li><button type="button" onClick={() => open('stories', () => onNavigate?.('restaurants'))}>Food Stories</button></li>
              <li><button type="button" onClick={() => open('offers', () => onNavigate?.('restaurants'))}>Offers &amp; Deals</button></li>
            </ul>
            <h3 className="tg-fsub">Social Links</h3>
            <div className="tg-socials" aria-label="Social links">
              <a href="#linkedin" onClick={(e) => e.preventDefault()} aria-label="LinkedIn" title="LinkedIn">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" /></svg>
              </a>
              <a href="#instagram" onClick={(e) => e.preventDefault()} aria-label="Instagram" title="Instagram">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" /></svg>
              </a>
              <a href="#facebook" onClick={(e) => e.preventDefault()} aria-label="Facebook" title="Facebook">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" /></svg>
              </a>
              <a href="#x" onClick={(e) => e.preventDefault()} aria-label="X (Twitter)" title="X">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
              </a>
              <a href="#youtube" onClick={(e) => e.preventDefault()} aria-label="YouTube" title="YouTube">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" /></svg>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom App Download Bar */}
        <div className="tg-appbar">
          <strong>For better experience, download the Twiggy Genie app now</strong>
          <div className="tg-store-btns">
            <button type="button" className="tg-store-btn" onClick={() => open('about')}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" /></svg>
              <span><small>Download on the</small><strong>App Store</strong></span>
            </button>
            <button type="button" className="tg-store-btn" onClick={() => open('about')}>
              <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M3.61 1.814L13.793 12 3.61 22.186a1.99 1.99 0 0 1-.61-1.436V3.25c0-.56.23-1.07.61-1.436Zm11.6 11.6 2.95 2.95-11.98 6.84 9.03-9.79Zm0-2.83L6.18.8l11.98 6.84-2.95 2.94Zm4.01-2.24 2.12 1.21c1.12.64 1.12 2.26 0 2.9l-2.12 1.21-2.74-2.66 2.74-2.66Z" /></svg>
              <span><small>GET IT ON</small><strong>Google Play</strong></span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
