import type { MenuItem, Restaurant } from './api';

export type PartnerType = 'Restaurant' | 'Cloud Kitchen' | 'Tiffin Service' | 'Bakery / Cafe';
export type PartnerStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface PartnerSampleItem {
  name: string;
  priceRupees: number;
  isVeg: boolean;
  description: string;
}

export interface PartnerApplication {
  id: string;           // e.g. TG-PART-1042
  shopId: number;       // 900001+ (disjoint from DB restaurant IDs)
  name: string;
  type: PartnerType;
  ownerName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  etaMin: number;
  cuisines: string[];
  pureVeg: boolean;
  allergenInfo: string;
  fssai: string;
  imageUrl: string;
  sampleItem: PartnerSampleItem;
  status: PartnerStatus;
  submittedAt: string;  // ISO
  crmNotes: string;
  rejectionReason: string;
}

export interface AdminActivity {
  id: string;
  text: string;
  kind: 'partner' | 'approve' | 'reject' | 'order';
  time: string;
}

const PARTNERS_KEY = 'twiggy_partner_apps_v1';
const ORDER_OVERRIDES_KEY = 'twiggy_admin_order_status_v1';
const ACTIVITY_KEY = 'twiggy_admin_activity_v1';
export const PARTNERS_EVENT = 'twiggy-partners-updated';

const CITY_COORDS: Record<string, [number, number]> = {
  gurugram: [28.4595, 77.0266],
  delhi: [28.6139, 77.2090],
  lucknow: [26.8467, 80.9462],
  agra: [27.1767, 78.0081],
  kanpur: [26.4499, 80.3319],
  'kanpur nagar': [26.4499, 80.3319],
  prayagraj: [25.4358, 81.8463],
  noida: [28.5355, 77.3910],
  bengaluru: [12.9716, 77.5946],
  mumbai: [19.0760, 72.8777],
  pune: [18.5204, 73.8567],
  hyderabad: [17.3850, 78.4867],
  jaipur: [26.9124, 75.7873],
  varanasi: [25.3176, 82.9739],
};

export function coordsForCity(city: string): [number, number] {
  const k = city.trim().toLowerCase();
  if (CITY_COORDS[k]) return CITY_COORDS[k];
  for (const [key, val] of Object.entries(CITY_COORDS)) {
    if (k.includes(key) || key.includes(k)) return val;
  }
  return [26.8467, 80.9462]; // central North India fallback (Lucknow)
}

const SEED_PARTNERS: PartnerApplication[] = [
  {
    id: 'TG-PART-1001',
    shopId: 900001,
    name: "Dadi's Sattvik Tiffin",
    type: 'Tiffin Service',
    ownerName: 'Sunita Mishra',
    phone: '9839001122',
    email: 'sunita.tiffin@example.com',
    city: 'Lucknow',
    address: 'Sector D, Aliganj, Near Kapoorthala Chauraha',
    lat: 26.8856,
    lng: 80.9432,
    radiusKm: 7,
    etaMin: 28,
    cuisines: ['North Indian', 'Thali', 'Home Style'],
    pureVeg: true,
    allergenInfo: 'Nut-free kitchen, no onion/garlic option available',
    fssai: '22726012000451',
    imageUrl: '',
    sampleItem: {
      name: 'Deluxe Sattvik Ghar-Ka-Khana Thali',
      priceRupees: 169,
      isVeg: true,
      description: '4 ghee phulkas, yellow dal tadka, seasonal sabzi, jeera rice, and fresh curd.',
    },
    status: 'PENDING',
    submittedAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    crmNotes: 'Strong local reviews. Verify packaging hygiene photos before approving.',
    rejectionReason: '',
  },
  {
    id: 'TG-PART-1002',
    shopId: 900002,
    name: 'SpiceCraft Cloud Kitchen',
    type: 'Cloud Kitchen',
    ownerName: 'Vikram Malhotra',
    phone: '9811445566',
    email: 'vikram@spicecraft.example',
    city: 'Gurugram',
    address: 'Plot 14, DLF Phase 3, Udyog Vihar Link Road',
    lat: 28.4944,
    lng: 77.0895,
    radiusKm: 8,
    etaMin: 24,
    cuisines: ['North Indian', 'Biryani', 'Rolls'],
    pureVeg: false,
    allergenInfo: 'Separate veg & non-veg prep zones; dairy options clearly marked',
    fssai: '10826005001189',
    imageUrl: '',
    sampleItem: {
      name: 'Smoked Paneer Tikka Bowl',
      priceRupees: 249,
      isVeg: true,
      description: 'Char-grilled malai paneer over herb pulao with mint yoghurt dip.',
    },
    status: 'PENDING',
    submittedAt: new Date(Date.now() - 1000 * 60 * 260).toISOString(),
    crmNotes: 'FSSAI verified on call. Ready for trial launch in Gurugram.',
    rejectionReason: '',
  },
];

function emitUpdate() {
  try {
    window.dispatchEvent(new Event(PARTNERS_EVENT));
  } catch { /* SSR/non-window safe */ }
}

export function readPartners(): PartnerApplication[] {
  try {
    const raw = localStorage.getItem(PARTNERS_KEY);
    if (!raw) {
      localStorage.setItem(PARTNERS_KEY, JSON.stringify(SEED_PARTNERS));
      return SEED_PARTNERS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return SEED_PARTNERS;
  }
}

export function savePartners(list: PartnerApplication[]) {
  try {
    localStorage.setItem(PARTNERS_KEY, JSON.stringify(list));
  } catch { /* storage blocked */ }
  emitUpdate();
}

export function readActivities(): AdminActivity[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch { /* ignore */ }
  return [
    { id: 'act-1', text: "New partner application: Dadi's Sattvik Tiffin (Lucknow)", kind: 'partner', time: '95 min ago' },
    { id: 'act-2', text: 'New partner application: SpiceCraft Cloud Kitchen (Gurugram)', kind: 'partner', time: '4 hr ago' },
    { id: 'act-3', text: 'Daily safety audit passed for 1,111+ active restaurants', kind: 'approve', time: 'Today' },
  ];
}

export function pushActivity(text: string, kind: AdminActivity['kind']) {
  const next: AdminActivity[] = [
    { id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, text, kind, time: 'Just now' },
    ...readActivities(),
  ].slice(0, 20);
  try {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
}

function nextShopId(list: PartnerApplication[]): number {
  const max = list.reduce((m, p) => Math.max(m, p.shopId || 900000), 900000);
  return max + 1;
}

function nextAppCode(list: PartnerApplication[]): string {
  const used = new Set(list.map((p) => p.id));
  let num = 1001 + list.length;
  while (used.has(`TG-PART-${num}`)) num++;
  return `TG-PART-${num}`;
}

export interface NewPartnerInput {
  name: string;
  type: PartnerType;
  ownerName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  etaMin: number;
  cuisines: string[];
  pureVeg: boolean;
  allergenInfo: string;
  fssai: string;
  imageUrl: string;
  sampleItem: PartnerSampleItem;
}

export function submitPartnerApplication(input: NewPartnerInput): PartnerApplication {
  const list = readPartners();
  const [fallbackLat, fallbackLng] = coordsForCity(input.city);
  const app: PartnerApplication = {
    id: nextAppCode(list),
    shopId: nextShopId(list),
    name: input.name.trim(),
    type: input.type,
    ownerName: input.ownerName.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    city: input.city.trim(),
    address: input.address.trim(),
    lat: input.lat ?? fallbackLat,
    lng: input.lng ?? fallbackLng,
    radiusKm: Math.max(1, Math.min(30, Number(input.radiusKm) || 5)),
    etaMin: Math.max(10, Math.min(90, Number(input.etaMin) || 30)),
    cuisines: input.cuisines.length ? input.cuisines : ['Indian'],
    pureVeg: input.pureVeg,
    allergenInfo: input.allergenInfo.trim() || 'Standard kitchen allergen disclosure',
    fssai: input.fssai.trim() || 'DEMO-PENDING',
    imageUrl: input.imageUrl.trim(),
    sampleItem: {
      name: input.sampleItem.name.trim(),
      priceRupees: Math.max(10, Number(input.sampleItem.priceRupees) || 149),
      isVeg: input.sampleItem.isVeg,
      description: input.sampleItem.description.trim() || 'Signature house dish prepared fresh to order.',
    },
    status: 'PENDING',
    submittedAt: new Date().toISOString(),
    crmNotes: '',
    rejectionReason: '',
  };
  savePartners([app, ...list]);
  pushActivity(`New partner application: ${app.name} (${app.city})`, 'partner');
  return app;
}

export function updatePartnerStatus(id: string, status: PartnerStatus, reason?: string): PartnerApplication[] {
  const list = readPartners();
  let targetName = id;
  const next = list.map((p) => {
    if (p.id !== id) return p;
    targetName = p.name;
    return {
      ...p,
      status,
      rejectionReason: status === 'REJECTED' ? (reason ?? p.rejectionReason) : '',
    };
  });
  savePartners(next);
  pushActivity(
    status === 'APPROVED'
      ? `Approved & launched live: ${targetName}`
      : status === 'REJECTED'
      ? `Rejected application: ${targetName}${reason ? ` (${reason})` : ''}`
      : `Moved back to pending: ${targetName}`,
    status === 'APPROVED' ? 'approve' : status === 'REJECTED' ? 'reject' : 'partner',
  );
  return next;
}

export function updatePartnerNotes(id: string, crmNotes: string): PartnerApplication[] {
  const next = readPartners().map((p) => (p.id === id ? { ...p, crmNotes } : p));
  savePartners(next);
  return next;
}

export function deletePartner(id: string): PartnerApplication[] {
  const list = readPartners();
  const target = list.find((p) => p.id === id);
  const next = list.filter((p) => p.id !== id);
  savePartners(next);
  if (target) pushActivity(`Archived partner entry: ${target.name}`, 'reject');
  return next;
}

/** Convert all APPROVED partners into Restaurant entries for live listing & map. */
export function approvedPartnersAsRestaurants(): Restaurant[] {
  return readPartners()
    .filter((p) => p.status === 'APPROVED')
    .map((p) => {
      const [fallbackLat, fallbackLng] = coordsForCity(p.city);
      return {
        id: p.shopId,
        name: p.name,
        city: p.city,
        cuisines: p.cuisines.length ? p.cuisines : ['Indian'],
        rating: 4.7,
        delivery_min: p.etaMin || 30,
        is_open: true,
        lat: p.lat ?? fallbackLat,
        lng: p.lng ?? fallbackLng,
        address: p.address,
        phone: p.phone,
        reviews: 12,
        category: p.type,
      };
    });
}

/** Check if a Restaurant ID belongs to an approved partner and return its menu item(s). */
export function getPartnerMenuItems(restaurantIdOrName: number | string): MenuItem[] | null {
  const match = readPartners().find(
    (p) =>
      p.status === 'APPROVED' &&
      (typeof restaurantIdOrName === 'number'
        ? p.shopId === restaurantIdOrName
        : p.name.toLowerCase() === restaurantIdOrName.toLowerCase()),
  );
  if (!match) return null;
  return [
    {
      id: match.shopId * 10 + 1,
      name: match.sampleItem.name,
      description: `${match.sampleItem.description} · ${match.allergenInfo}`,
      restaurant_id: match.shopId,
      restaurant: match.name,
      price_rupees: match.sampleItem.priceRupees,
      is_veg: match.pureVeg ? true : match.sampleItem.isVeg,
      spice_level: 1,
      allergens: [],
      eta_min: match.etaMin || 30,
    },
  ];
}

export function readOrderStatusOverrides(): Record<number, string> {
  try {
    const raw = localStorage.getItem(ORDER_OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function setOrderStatusOverride(orderId: number, status: string) {
  const next = { ...readOrderStatusOverrides(), [orderId]: status };
  try {
    localStorage.setItem(ORDER_OVERRIDES_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  pushActivity(`Order #${orderId} status updated to ${status}`, 'order');
  return next;
}
