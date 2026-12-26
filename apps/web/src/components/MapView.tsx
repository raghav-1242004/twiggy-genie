import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { api, type Address, type Order, type Profile, type Restaurant } from '../api';
import { FALLBACK_FOOD_IMAGE, getRestaurantCover } from '../dishImages';
import { approvedPartnersAsRestaurants, PARTNERS_EVENT } from '../partnerStore';
import { ALL_STATE_NAMES, getStateForCity, INDIA_STATES_DISTRICTS } from '../indiaLocations';
import VoiceButton from './VoiceButton';

const CITY_CENTERS: Record<string, [number, number]> = {
  Gurugram: [28.4595, 77.0266],
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Pune: [18.5204, 73.8567],
  Sitapur: [27.5619, 80.682],
  Jaunpur: [25.7464, 82.6837],
  Azamgarh: [26.0685, 83.1836],
  Ghazipur: [25.5878, 83.5783],
  Prayagraj: [25.4358, 81.8463],
  Agra: [27.1767, 78.0081],
  Hardoi: [27.3949, 80.131],
  Bijnor: [29.3724, 78.1358],
  Lucknow: [26.8467, 80.9462],
  'Kanpur Nagar': [26.4499, 80.3319],
  Etawah: [26.7855, 79.0158],
  Jaswantnagar: [26.8794, 78.8998],
};

const KNOWN_COORDS: Record<string, [number, number]> = {
  'Sector 29 Tandoor Co.': [28.4698, 77.0628],
  'Dosa Plaza Cyber Hub': [28.495, 77.0895],
  'Wok This Way': [28.4595, 77.072],
  'Koramangala Tiffin Room': [12.9352, 77.6245],
  'Nizam Dum House': [12.9611, 77.6387],
  'Chaat Street Indiranagar': [12.9784, 77.6408],
  'Bandra Chaat Corner': [19.0596, 72.8295],
  'Thali Ghar Dadar': [19.0178, 72.8478],
  'Mainland Wok Andheri': [19.1136, 72.8697],
  'Karol Bagh Dhaba': [28.6519, 77.1909],
  'Paratha Gali Express': [28.6562, 77.2301],
  'Biryani Blues CP': [28.6315, 77.2167],
  'Paradise Style Biryani': [17.4416, 78.4872],
  'Andhra Mess Banjara': [17.4156, 78.4347],
  'Tandoori Nights': [17.4326, 78.4071],
  'Misal House Kothrud': [18.5074, 73.8077],
  'Sattvik Thali Pune': [18.5167, 73.8415],
  'Dragon Bowl FC Road': [18.5284, 73.8411],
};

const ACTIVE_STATUSES = new Set(['placed', 'accepted', 'preparing', 'out_for_delivery']);
const TRACK_STEPS = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'picked_up', label: 'Picked Up' },
  { key: 'on_the_way', label: 'On the Way' },
  { key: 'delivered', label: 'Delivered' },
];

function getCoords(r: Restaurant): { lat: number; lng: number; approx: boolean } {
  if (typeof r.lat === 'number' && typeof r.lng === 'number' && Number.isFinite(r.lat) && Number.isFinite(r.lng)) {
    return { lat: r.lat, lng: r.lng, approx: false };
  }
  const known = KNOWN_COORDS[r.name];
  if (known) return { lat: known[0], lng: known[1], approx: true };
  const center = CITY_CENTERS[r.city] ?? [20.5937, 78.9629];
  const jitterLat = ((r.id * 37) % 100 - 50) * 0.0012;
  const jitterLng = ((r.id * 73) % 100 - 50) * 0.0012;
  return { lat: center[0] + jitterLat, lng: center[1] + jitterLng, approx: true };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function buildRoutePoints(start: [number, number], end: [number, number], steps = 12): [number, number][] {
  const pts: [number, number][] = [];
  const dLat = end[0] - start[0];
  const dLng = end[1] - start[1];
  // Slight perpendicular curve to look like a real road route.
  const curveLat = -dLng * 0.16;
  const curveLng = dLat * 0.16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const arch = Math.sin(Math.PI * t);
    pts.push([
      start[0] + dLat * t + curveLat * arch,
      start[1] + dLng * t + curveLng * arch,
    ]);
  }
  return pts;
}

function interpolateOnPath(path: [number, number][], progress: number): [number, number] {
  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * (path.length - 1);
  const idx = Math.min(path.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const a = path[idx];
  const b = path[idx + 1];
  return [a[0] + (b[0] - a[0]) * localT, a[1] + (b[1] - a[1]) * localT];
}

function stepFromProgress(p: number): number {
  if (p < 0.1) return 0;
  if (p < 0.3) return 1;
  if (p < 0.45) return 2;
  if (p < 0.98) return 3;
  return 4;
}

const StoreSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9"/><path d="M9 20v-6h6v6"/></svg>`;
const BikeSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#2A2A2A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm-3 11.5V14l-3-3 4-3 2 3h2"/></svg>`;
const HomeSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;

export default function MapView({
  profile,
  focusRestaurantId,
  trackOrderId,
  onClearTrackOrder,
  onOpenMenu,
  onOpenOrders,
}: {
  profile: Profile | null;
  focusRestaurantId: number | null;
  trackOrderId?: number | null;
  onClearTrackOrder?: () => void;
  onOpenMenu: (restaurant: Restaurant) => void;
  onOpenOrders?: () => void;
}) {
  const [mode, setMode] = useState<'explore' | 'tracking'>(trackOrderId ? 'tracking' : 'explore');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [savedAddr, setSavedAddr] = useState<Address | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<string>('ALL');
  const [city, setCity] = useState<string>(profile?.city ?? 'ALL');
  const [cuisine, setCuisine] = useState('ALL');
  const [activeId, setActiveId] = useState<number | null>(focusRestaurantId);
  const [locating, setLocating] = useState(false);
  const [geoNote, setGeoNote] = useState('');
  const [toast, setToast] = useState('');

  // Live rider simulation progress (0.0 → 1.0)
  const [riderProgress, setRiderProgress] = useState(0.32);

  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const exploreLayerRef = useRef<L.LayerGroup | null>(null);
  const trackingLayerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const riderMarkerRef = useRef<L.Marker | null>(null);
  const doneLineRef = useRef<L.Polyline | null>(null);
  const remLineRef = useRef<L.Polyline | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const onOpenMenuRef = useRef(onOpenMenu);
  onOpenMenuRef.current = onOpenMenu;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2800);
  };

  useEffect(() => {
    if (trackOrderId) {
      setMode('tracking');
      setRiderProgress(0.28);
      onClearTrackOrder?.();
    }
  }, [trackOrderId, onClearTrackOrder]);

  useEffect(() => {
    let base: Restaurant[] = [];
    const mergeAndSet = () => {
      const livePartners = approvedPartnersAsRestaurants();
      const ids = new Set(livePartners.map((p) => p.id));
      const merged = [...livePartners, ...base.filter((r) => !ids.has(r.id))];
      setRestaurants(merged);
      return merged;
    };
    setLoading(true);
    Promise.all([
      api.restaurants(),
      api.orders().catch(() => [] as Order[]),
      api.addresses().catch(() => [] as Address[]),
    ])
      .then(([rows, orderRows, addrRows]) => {
        base = rows;
        const merged = mergeAndSet();
        setOrders(orderRows);
        setSavedAddr(addrRows.find((a) => a.is_default) ?? addrRows[0] ?? null);
        if (focusRestaurantId != null) {
          const target = merged.find((r) => r.id === focusRestaurantId);
          if (target) {
            setMode('explore');
            setStateFilter(getStateForCity(target.city));
            setCity(target.city);
            setActiveId(target.id);
          }
        }
      })
      .catch((e) => setError(e.message ?? 'Could not load map data'))
      .finally(() => setLoading(false));
    window.addEventListener(PARTNERS_EVENT, mergeAndSet);
    return () => window.removeEventListener(PARTNERS_EVENT, mergeAndSet);
  }, [focusRestaurantId]);

  const activeOrder = useMemo(() => {
    if (trackOrderId) {
      const exact = orders.find((o) => o.order_id === trackOrderId);
      if (exact) return exact;
    }
    return orders.find((o) => ACTIVE_STATUSES.has(o.status)) ?? orders[0] ?? null;
  }, [orders, trackOrderId]);

  const isDemoTracking = !activeOrder || !ACTIVE_STATUSES.has(activeOrder.status);

  const trackedRestaurant = useMemo(() => {
    if (activeOrder) {
      const found = restaurants.find((r) => r.name.toLowerCase() === activeOrder.restaurant.toLowerCase());
      if (found) return found;
    }
    return restaurants.find((r) => r.city === (profile?.city ?? 'Gurugram')) ?? restaurants[0] ?? null;
  }, [activeOrder, restaurants, profile?.city]);

  const routeInfo = useMemo(() => {
    const restCoords: [number, number] = trackedRestaurant
      ? (() => { const c = getCoords(trackedRestaurant); return [c.lat, c.lng]; })()
      : [28.4698, 77.0628];
    const userCoords: [number, number] = savedAddr?.lat != null && savedAddr?.lng != null
      ? [savedAddr.lat, savedAddr.lng]
      : [restCoords[0] - 0.022, restCoords[1] - 0.026];
    const path = buildRoutePoints(restCoords, userCoords, 16);
    const totalMeters = L.latLng(restCoords).distanceTo(L.latLng(userCoords));
    return { restCoords, userCoords, path, totalKm: Math.max(0.4, totalMeters / 1000) };
  }, [trackedRestaurant, savedAddr]);

  // Animate live rider smoothly every 900ms while in tracking mode.
  useEffect(() => {
    if (mode !== 'tracking') return;
    const t = setInterval(() => {
      setRiderProgress((p) => (p >= 0.96 ? 0.14 : Number((p + 0.022).toFixed(3))));
    }, 900);
    return () => clearInterval(t);
  }, [mode]);

  const cityCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of restaurants) map[r.city] = (map[r.city] ?? 0) + 1;
    return map;
  }, [restaurants]);

  const availableCities = useMemo(() => {
    if (stateFilter === 'ALL') return Object.keys(cityCounts).sort();
    return [...(INDIA_STATES_DISTRICTS[stateFilter] ?? [])].sort();
  }, [stateFilter, cityCounts]);

  const cuisines = useMemo(() => Array.from(new Set(restaurants.flatMap((r) => r.cuisines))).sort(), [restaurants]);
  const featuredCities = useMemo(() => Object.keys(cityCounts).sort(), [cityCounts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return restaurants.filter((r) => {
      const rState = getStateForCity(r.city);
      if (stateFilter !== 'ALL' && rState !== stateFilter) return false;
      if (city !== 'ALL' && r.city !== city) return false;
      if (cuisine !== 'ALL' && !r.cuisines.includes(cuisine)) return false;
      if (q && !`${r.name} ${r.city} ${rState} ${r.cuisines.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [restaurants, stateFilter, city, cuisine, query]);

  const hasApprox = useMemo(() => filtered.some((r) => getCoords(r).approx), [filtered]);

  // Initialize Leaflet map once.
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const startCenter = (profile?.city && CITY_CENTERS[profile.city]) || [20.5937, 78.9629];
    const map = L.map(mapElRef.current, { zoomControl: true }).setView(startCenter, profile?.city ? 12 : 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    exploreLayerRef.current = L.layerGroup().addTo(map);
    trackingLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = setTimeout(() => map.invalidateSize(), 150);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      exploreLayerRef.current = null;
      trackingLayerRef.current = null;
      riderMarkerRef.current = null;
      doneLineRef.current = null;
      remLineRef.current = null;
    };
  }, [profile?.city]);

  // Explore markers effect.
  useEffect(() => {
    const map = mapRef.current;
    const layer = exploreLayerRef.current;
    const trackLayer = trackingLayerRef.current;
    if (!map || !layer || !trackLayer) return;

    layer.clearLayers();
    markersRef.current.clear();
    if (mode !== 'explore') return;
    trackLayer.clearLayers();
    riderMarkerRef.current = null;
    doneLineRef.current = null;
    remLineRef.current = null;

    const bounds: [number, number][] = [];
    const baseList = stateFilter === 'ALL' && city === 'ALL' && !query.trim() ? filtered.slice(0, 200) : filtered;
    const renderList = activeId != null && !baseList.some((r) => r.id === activeId)
      ? (() => { const target = restaurants.find((r) => r.id === activeId); return target ? [target, ...baseList] : baseList; })()
      : baseList;
    for (const r of renderList) {
      const { lat, lng, approx } = getCoords(r);
      bounds.push([lat, lng]);
      const isFocused = activeId === r.id;
      const icon = L.divIcon({
        className: 'map-pin-wrap',
        html: `<div class="map-pin ${isFocused ? 'active focused' : ''}"><span>${r.rating.toFixed(1)}★</span></div>`,
        iconSize: isFocused ? [66, 36] : [54, 30],
        iconAnchor: isFocused ? [33, 36] : [27, 30],
        popupAnchor: [0, isFocused ? -34 : -28],
      });
      const dirsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
      const popupEl = document.createElement('div');
      popupEl.className = 'map-popup';
      popupEl.innerHTML = `
        <img src="${getRestaurantCover(r.name, r.cuisines, r.id)}" alt="${escapeHtml(r.name)}" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:8px;margin-bottom:4px;display:block;background:#2A2A2A" onerror="this.onerror=null;this.src='${FALLBACK_FOOD_IMAGE}'" />
        <strong>${escapeHtml(r.name)}</strong>
        <div class="map-popup-meta">${escapeHtml(r.category ? `${r.category} · ` : '')}${escapeHtml(r.cuisines.join(', '))}</div>
        <div class="map-popup-meta">${r.is_open ? '🟢 Open now' : '🔴 Closed'} · ${r.delivery_min} min · ${r.rating.toFixed(1)} ★${r.reviews ? ` (${r.reviews})` : ''}${approx ? ' · approx.' : ''}</div>
        ${r.address ? `<div class="map-popup-meta">${escapeHtml(r.address)}</div>` : ''}
        ${r.phone ? `<div class="map-popup-meta">📞 ${escapeHtml(r.phone)}</div>` : ''}
      `;
      const actionRow = document.createElement('div');
      actionRow.className = 'map-popup-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'primary map-popup-btn';
      btn.textContent = 'View menu';
      btn.addEventListener('click', () => onOpenMenuRef.current(r));
      const dirLink = document.createElement('a');
      dirLink.href = dirsUrl;
      dirLink.target = '_blank';
      dirLink.rel = 'noopener noreferrer';
      dirLink.className = 'map-dir-link';
      dirLink.textContent = 'Get Directions ↗';
      actionRow.appendChild(btn);
      actionRow.appendChild(dirLink);
      popupEl.appendChild(actionRow);

      const marker = L.marker([lat, lng], { icon, zIndexOffset: isFocused ? 700 : 0 }).addTo(layer).bindPopup(popupEl);
      marker.on('click', () => setActiveId(r.id));
      markersRef.current.set(r.id, marker);
    }

    if (activeId != null && markersRef.current.has(activeId)) {
      const m = markersRef.current.get(activeId)!;
      map.flyTo(m.getLatLng(), 16, { duration: 0.75 });
      m.openPopup();
      setTimeout(() => cardRefs.current.get(activeId)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    } else if (bounds.length === 1) {
      map.flyTo(bounds[0], 14, { duration: 0.5 });
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 14 });
    }
  }, [filtered, activeId, mode, restaurants, stateFilter, city, query]);

  // Live Tracking static markers & route setup.
  useEffect(() => {
    const map = mapRef.current;
    const layer = trackingLayerRef.current;
    const exploreLayer = exploreLayerRef.current;
    if (!map || !layer || !exploreLayer || mode !== 'tracking') return;

    exploreLayer.clearLayers();
    layer.clearLayers();

    const { restCoords, userCoords, path } = routeInfo;
    const riderPos = interpolateOnPath(path, riderProgress);
    const splitIdx = Math.max(1, Math.min(path.length - 1, Math.round(riderProgress * (path.length - 1))));
    const donePts = [...path.slice(0, splitIdx), riderPos];
    const remPts = [riderPos, ...path.slice(splitIdx)];

    doneLineRef.current = L.polyline(donePts, { color: '#2A2A2A', weight: 5, opacity: 0.92 }).addTo(layer);
    remLineRef.current = L.polyline(remPts, { color: '#E10600', weight: 4.5, opacity: 0.95, dashArray: '8 8' }).addTo(layer);

    const restIcon = L.divIcon({
      className: 'map-pin-wrap',
      html: `<div class="trk-pin trk-rest" title="${escapeHtml(trackedRestaurant?.name ?? 'Restaurant')}">${StoreSvg}</div>`,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });
    L.marker(restCoords, { icon: restIcon })
      .addTo(layer)
      .bindTooltip(trackedRestaurant?.name ?? 'Restaurant', { direction: 'top', offset: [0, -18] });

    const homeLabel = activeOrder?.address || (savedAddr ? `${savedAddr.line}, ${savedAddr.city}` : `${profile?.city ?? 'Gurugram'} (Home)`);
    const homeIcon = L.divIcon({
      className: 'map-pin-wrap',
      html: `<div class="trk-pin trk-home" title="Delivery address">${HomeSvg}</div>`,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });
    L.marker(userCoords, { icon: homeIcon })
      .addTo(layer)
      .bindTooltip(homeLabel, { direction: 'top', offset: [0, -18] });

    const riderIcon = L.divIcon({
      className: 'map-pin-wrap',
      html: `<div class="trk-pin trk-rider" title="Delivery Partner">${BikeSvg}</div>`,
      iconSize: [42, 42],
      iconAnchor: [21, 21],
    });
    riderMarkerRef.current = L.marker(riderPos, { icon: riderIcon, zIndexOffset: 500 })
      .addTo(layer)
      .bindTooltip('Ramesh Kumar · Rider', { direction: 'top', offset: [0, -20] });

    map.fitBounds([restCoords, userCoords, riderPos], { padding: [58, 58], maxZoom: 15 });
  }, [mode, routeInfo, trackedRestaurant, activeOrder, savedAddr, profile?.city]);

  // Smoothly move rider marker & update polyline on each tick without rebuilding map.
  useEffect(() => {
    if (mode !== 'tracking' || !riderMarkerRef.current || !doneLineRef.current || !remLineRef.current) return;
    const { path } = routeInfo;
    const riderPos = interpolateOnPath(path, riderProgress);
    const splitIdx = Math.max(1, Math.min(path.length - 1, Math.round(riderProgress * (path.length - 1))));
    riderMarkerRef.current.setLatLng(riderPos);
    doneLineRef.current.setLatLngs([...path.slice(0, splitIdx), riderPos]);
    remLineRef.current.setLatLngs([riderPos, ...path.slice(splitIdx)]);
  }, [riderProgress, mode, routeInfo]);

  const remainingKm = Math.max(0.1, Number((routeInfo.totalKm * (1 - riderProgress)).toFixed(1)));
  const etaMins = Math.max(1, Math.round(remainingKm * 4.5));
  const trackStepIdx = stepFromProgress(riderProgress);

  function selectRestaurant(r: Restaurant) {
    setActiveId(r.id);
    const c = getCoords(r);
    mapRef.current?.flyTo([c.lat, c.lng], 14, { duration: 0.5 });
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setGeoNote('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    setGeoNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        let nearest = '';
        let bestKm = Infinity;
        for (const [c, [clat, clng]] of Object.entries(CITY_CENTERS)) {
          const dLat = (clat - latitude) * 111;
          const dLng = (clng - longitude) * 111 * Math.cos((latitude * Math.PI) / 180);
          const km = Math.hypot(dLat, dLng);
          if (km < bestKm) { bestKm = km; nearest = c; }
        }
        const map = mapRef.current;
        if (map) {
          userMarkerRef.current?.remove();
          const youIcon = L.divIcon({ className: 'map-pin-wrap', html: '<div class="you-pin" title="You are here"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
          userMarkerRef.current = L.marker([latitude, longitude], { icon: youIcon }).addTo(map).bindPopup('<strong>You are here</strong>');
        }
        if (nearest) {
          setMode('explore');
          setStateFilter(getStateForCity(nearest));
          setCity(nearest);
          setActiveId(null);
          setGeoNote(`Nearest active city: ${nearest} (~${Math.round(bestKm)} km away)`);
        }
        setLocating(false);
      },
      () => {
        setGeoNote('Location permission denied. Pick a state or city above.');
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }

  return (
    <section className="contentpane map-page">
      {toast && (
        <div className="pf-toast success" role="status" aria-live="polite">
          <span className="pf-toast-icon">✓</span>
          <span>{toast}</span>
          <button type="button" className="pf-toast-close" onClick={() => setToast('')} aria-label="Dismiss">&times;</button>
        </div>
      )}

      <div className="section-head map-head">
        <div>
          <h1>{mode === 'tracking' ? 'Live Delivery Tracking' : 'Restaurant Map'}</h1>
          <p className="hint">
            {mode === 'tracking'
              ? `${isDemoTracking ? 'Live simulated route' : `Tracking Order #${activeOrder!.order_id}`} · Auto-updating every second`
              : `Showing ${filtered.length} of ${restaurants.length} restaurants${hasApprox ? ' (approximate pins where GPS missing)' : ''}`}
          </p>
        </div>

        <div className="map-mode-toggle" role="tablist" aria-label="Map mode">
          <button type="button" role="tab" aria-selected={mode === 'explore'} className={mode === 'explore' ? 'on' : ''} onClick={() => setMode('explore')}>
            🗺️ Explore Map
          </button>
          <button type="button" role="tab" aria-selected={mode === 'tracking'} className={mode === 'tracking' ? 'on' : ''} onClick={() => setMode('tracking')}>
            🛵 Live Tracking
          </button>
        </div>
      </div>

      {mode === 'explore' && (
        <>
          <div className="filter-bar">
            <div className="search-box">
              <svg className="search-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setVoiceError(''); setActiveId(null); }}
                placeholder="Search restaurants, district, state, or cuisine..."
                aria-label="Search restaurants on map"
              />
              {query && <button type="button" className="clear-btn" onClick={() => setQuery('')} aria-label="Clear search">&times;</button>}
              <VoiceButton
                label="Speak to search map"
                onTranscript={(text) => { setQuery(text); setVoiceError(''); setActiveId(null); }}
                onError={setVoiceError}
              />
            </div>

            <select aria-label="Filter by state" value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setCity('ALL'); setActiveId(null); }}>
              <option value="ALL">All States ({ALL_STATE_NAMES.length})</option>
              {ALL_STATE_NAMES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>

            <select aria-label="Filter by district or city" value={city} onChange={(e) => { setCity(e.target.value); setActiveId(null); }}>
              <option value="ALL">All Districts</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>{c}{cityCounts[c] ? ` (${cityCounts[c]})` : ''}</option>
              ))}
            </select>

            <select aria-label="Filter by cuisine" value={cuisine} onChange={(e) => { setCuisine(e.target.value); setActiveId(null); }}>
              <option value="ALL">All cuisines</option>
              {cuisines.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <button type="button" className="secondary-btn locate-btn" disabled={locating} onClick={locateMe}>
              {locating ? 'Locating…' : '📍 Locate Me'}
            </button>

            {(query || cuisine !== 'ALL' || city !== 'ALL' || stateFilter !== 'ALL') && (
              <button type="button" className="link reset-btn" onClick={() => { setQuery(''); setStateFilter('ALL'); setCuisine('ALL'); setCity('ALL'); setActiveId(null); setGeoNote(''); }}>Reset</button>
            )}
          </div>

          <div className="city-pills map-pills-scroll" role="group" aria-label="Quick active cities">
            <button type="button" className={city === 'ALL' && stateFilter === 'ALL' ? 'pill on' : 'pill'} onClick={() => { setStateFilter('ALL'); setCity('ALL'); setActiveId(null); }}>All India</button>
            {featuredCities.map((c) => (
              <button type="button" key={c} className={city === c ? 'pill on' : 'pill'} onClick={() => { setStateFilter(getStateForCity(c)); setCity(c); setActiveId(null); }}>{c}</button>
            ))}
          </div>
        </>
      )}

      {geoNote && <p className="hint geo-note" role="status">{geoNote}</p>}
      {voiceError && <p className="error" role="alert">{voiceError}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <div className="map-layout">
        <div className="map-canvas-wrap">
          <div ref={mapElRef} className="map-canvas" aria-label="Interactive map" />
          {loading && <div className="map-overlay">Loading map...</div>}
          {mode === 'tracking' && (
            <div className="trk-floating-stats" role="status">
              <span><strong>{remainingKm.toFixed(1)} km</strong> away</span>
              <span className="trk-sep">·</span>
              <span><strong>{etaMins} min</strong> left</span>
            </div>
          )}
        </div>

        <aside className="map-sidebar" aria-label={mode === 'tracking' ? 'Live tracking summary' : 'Restaurants on map'}>
          {mode === 'tracking' ? (
            <div className="trk-card">
              <div className="trk-card-head">
                <div>
                  <span className="trk-live-badge"><i className="ord-pulse-dot" aria-hidden="true" /> {isDemoTracking ? 'Demo Live Tracking' : 'Live Order'}</span>
                  <h2>{trackedRestaurant?.name ?? activeOrder?.restaurant ?? 'Twiggy Kitchen'}</h2>
                  <p className="hint">{activeOrder ? `Order #${activeOrder.order_id}` : 'Previewing active delivery route'}</p>
                </div>
              </div>

              <div className="trk-stats-row">
                <div className="trk-stat-box">
                  <span>Distance</span>
                  <strong>{remainingKm.toFixed(1)} km</strong>
                </div>
                <div className="trk-stat-box accent">
                  <span>Arriving in</span>
                  <strong>{etaMins} min</strong>
                </div>
              </div>

              <ol className="trk-stepper" aria-label="Delivery progress">
                {TRACK_STEPS.map((st, idx) => (
                  <li key={st.key} className={idx < trackStepIdx ? 'done' : idx === trackStepIdx ? 'now' : ''}>
                    <span className="trk-step-dot">{idx < trackStepIdx ? '✓' : ''}</span>
                    <span>{st.label}</span>
                  </li>
                ))}
              </ol>

              <div className="trk-rider-row">
                <span className="trk-rider-avatar" aria-hidden="true">RK</span>
                <div className="trk-rider-info">
                  <strong>Ramesh Kumar <span className="trk-rating">4.9★</span></strong>
                  <small>HR-26-DK-4821 · Delivery Partner</small>
                </div>
                <div className="trk-rider-btns">
                  <button type="button" className="trk-icon-btn" title="Call rider" aria-label="Call rider" onClick={() => notify('Calling Ramesh Kumar (+91 98XXX X4821)…')}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
                  </button>
                  <button type="button" className="trk-icon-btn" title="Message rider" aria-label="Message rider" onClick={() => notify('Message sent to Ramesh: "Please call when outside."')}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
                  </button>
                </div>
              </div>

              <div className="trk-order-box">
                <strong>Order Summary</strong>
                {activeOrder ? (
                  <ul>
                    {activeOrder.items.map((item, i) => (
                      <li key={i}>{item.qty}× {item.name}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="hint">1× Paneer Butter Masala, 2× Butter Naan (Demo preview)</p>
                )}
                <div className="trk-order-links">
                  {trackedRestaurant && (
                    <button type="button" className="link" onClick={() => onOpenMenu(trackedRestaurant)}>View Menu</button>
                  )}
                  {onOpenOrders && (
                    <button type="button" className="link" onClick={onOpenOrders}>Order Details</button>
                  )}
                </div>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="map-empty-box">
              <p className="hint">No partnered restaurants yet in {city !== 'ALL' ? city : stateFilter}.</p>
              <button type="button" className="secondary-btn" onClick={() => { setStateFilter('ALL'); setCity('ALL'); setQuery(''); }}>Show Active Cities</button>
            </div>
          ) : (
            filtered.slice(0, 80).map((r) => (
              <div
                key={r.id}
                ref={(el) => { if (el) cardRefs.current.set(r.id, el); else cardRefs.current.delete(r.id); }}
                className={`map-item ${activeId === r.id ? 'active' : ''}`}
                onClick={() => selectRestaurant(r)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectRestaurant(r); } }}
              >
                <div className="map-item-top">
                  <strong>{r.name}</strong>
                  <span className="rating">{r.rating.toFixed(1)} ★</span>
                </div>
                <small>{r.city} · {r.cuisines.join(', ')}</small>
                <div className="map-item-actions">
                  <span className="eta-chip">{r.delivery_min} min</span>
                  <button type="button" className="link" onClick={(e) => { e.stopPropagation(); onOpenMenu(r); }}>View menu</button>
                </div>
              </div>
            ))
          )}
        </aside>
      </div>
    </section>
  );
}
