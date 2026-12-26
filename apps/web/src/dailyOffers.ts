export interface DailyOffer {
  dayIndex: number; // 0 = Sun ... 6 = Sat
  dayName: string;
  title: string;
  description: string;
  code: string;
  badge: string;
  minSubtotal: number;
  freeDelivery?: boolean;
  compute: (subtotal: number, deliveryFee: number) => number;
}

export const WEEKLY_OFFERS: DailyOffer[] = [
  {
    dayIndex: 1,
    dayName: 'Monday',
    title: 'Monday Munchies',
    description: 'Flat 20% OFF on orders above ₹299',
    code: 'MON20',
    badge: '20% OFF',
    minSubtotal: 299,
    compute: (s) => Math.round(s * 0.2),
  },
  {
    dayIndex: 2,
    dayName: 'Tuesday',
    title: 'Tasty Tuesday',
    description: 'Free Delivery + ₹50 OFF on Tiffin & Veg Thali',
    code: 'TUE50',
    badge: 'FREE DEL + ₹50',
    minSubtotal: 100,
    freeDelivery: true,
    compute: (_s, deliveryFee) => 50 + deliveryFee,
  },
  {
    dayIndex: 3,
    dayName: 'Wednesday',
    title: 'Midweek Cravings',
    description: 'Flat ₹100 OFF on Biryani & Chinese',
    code: 'WED100',
    badge: '₹100 OFF',
    minSubtotal: 249,
    compute: () => 100,
  },
  {
    dayIndex: 4,
    dayName: 'Thursday',
    title: 'Thali Thursday',
    description: 'Buy 1 Get 1 on Selected Combos',
    code: 'THUBOGO',
    badge: 'BOGO DEAL',
    minSubtotal: 180,
    compute: (s) => Math.min(200, Math.round(s * 0.35)),
  },
  {
    dayIndex: 5,
    dayName: 'Friday',
    title: 'Feast Friday',
    description: 'Flat 25% OFF up to ₹150',
    code: 'FRI25',
    badge: '25% OFF',
    minSubtotal: 150,
    compute: (s) => Math.min(150, Math.round(s * 0.25)),
  },
  {
    dayIndex: 6,
    dayName: 'Saturday',
    title: 'Weekend Special',
    description: 'Flat 30% OFF on Family Meals & Pizza',
    code: 'SAT30',
    badge: '30% OFF',
    minSubtotal: 250,
    compute: (s) => Math.min(250, Math.round(s * 0.3)),
  },
  {
    dayIndex: 0,
    dayName: 'Sunday',
    title: 'Sunday Brunch',
    description: 'Flat 20% OFF + Free Dessert on orders above ₹499',
    code: 'SUN20',
    badge: '20% + DESSERT',
    minSubtotal: 499,
    compute: (s) => Math.round(s * 0.2),
  },
];

export function getTodayOffer(): DailyOffer {
  const day = new Date().getDay();
  return WEEKLY_OFFERS.find((o) => o.dayIndex === day) ?? WEEKLY_OFFERS[0];
}

export function findOfferByCode(code: string): DailyOffer | undefined {
  const norm = code.trim().toUpperCase();
  return WEEKLY_OFFERS.find((o) => o.code === norm);
}
