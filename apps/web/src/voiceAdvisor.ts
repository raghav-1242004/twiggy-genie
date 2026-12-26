import type { Profile } from './api';

const MUTE_KEY = 'twiggy_voice_muted_v1';
const VOICE_NAME_KEY = 'twiggy_preferred_voice_v1';
const WELCOME_KEY = 'twiggy_pending_welcome_v1';
export const VOICE_MUTE_EVENT = 'twiggy-voice-muted';
export const TEST_FUNNY_EVENT = 'twiggy-test-funny';

export const FUNNY_LINES: string[] = [
  'Biryani ki khushboo yahan tak aa rahi hai... ek handi toh banti hai boss!',
  'Garam momos + teekhi laal chutney = mood instant 100x! Order kar doon?',
  'Pet mein chuhe DJ baja rahe hain kya? Ek sizzling paneer roll mangwa lo!',
  'Diet kal se shuru hoti hai... aaj cheesy pizza slice par haq hai!',
  'Crispy golden samosa aur garam masala chai, shaam aur kya chahiye yaar?',
  'Ghar wale pooch rahe hain kya khaya? Abhi tak sirf scroll kar rahe ho?',
  'Butter naan toot raha hai aur dal makhani bula rahi hai — der mat karo!',
  'Laptop ya phone se aankhein hatao, ek juicy burger ya kathi roll khilao!',
  'Thoda meetha ho jaaye? Garam gulab jamun muh mein ghul jaayega!',
  'Aaj kitchen ko chhutti de do, garam ghar-jaisi thali Genie le aayega!',
  'Khali pet dimaag nahi chalta — ek crispy dosa ya pav bhaji banta hai!',
  'Cold coffee + loaded fries — padhai aur coding dono double fast!',
  'Zindagi chhoti hai, extra cheese aur butter se kanjoosi kyun?',
  'Raat ki bhookh sabse dangerous hoti hai... light veg roll ready rakho!',
  'Ek plate Hakka noodles aur Manchurian — aur kya chahiye jeene ke liye?',
  'Paani pee lo, aur saath mein kuch chatpata bhi order kar lo!',
  'Spin wheel ghumaya kya? Free coins + yummy deal wait kar rahi hai!',
  'Swaad ke liye wait mat karo — bas ek tap, aur khana garma-garam haath mein!',
];

let lastFunnyIdx = -1;
let cachedVoices: SpeechSynthesisVoice[] = [];

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function refreshVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) cachedVoices = list;
  } catch { /* ignore */ }
  return cachedVoices;
}

// Preload voices immediately & subscribe to Chrome/Edge async voiceschanged
if (isSpeechSupported()) {
  refreshVoices();
  try {
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  } catch { /* ignore */ }
}

/** Score voices to strongly favor warm, sweet, natural Indian/female voices. */
function scoreSweetVoice(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase();
  const lang = v.lang.toLowerCase();
  let score = 0;

  // Natural / Neural online voices sound dramatically sweeter & human-like
  if (name.includes('natural')) score += 60;
  if (name.includes('online')) score += 20;
  if (name.includes('google')) score += 45;

  // Top-tier sweet Indian & Hindi female voices
  if (name.includes('swara')) score += 120;      // Microsoft Swara Online (Natural) - Hindi India (super sweet!)
  if (name.includes('neerja')) score += 115;     // Microsoft Neerja Online (Natural) - English India (very warm!)
  if (name.includes('google हिन्दी') || name.includes('google hindi')) score += 105;
  if (name.includes('heera')) score += 75;       // Microsoft Heera - English India
  if (name.includes('kalpana')) score += 72;     // Microsoft Kalpana - Hindi India
  if (name.includes('lekha')) score += 80;       // macOS Hindi sweet female
  if (name.includes('veena')) score += 76;       // macOS Indian English female
  if (name.includes('aria') || name.includes('jenny') || name.includes('ava') || name.includes('emma')) score += 65;
  if (name.includes('zira') || name.includes('samantha') || name.includes('karen') || name.includes('female')) score += 35;

  // Prefer Indian locale
  if (lang === 'en-in') score += 35;
  else if (lang === 'hi-in') score += 32;
  else if (lang.startsWith('en-gb') || lang.startsWith('en-us')) score += 12;

  // Penalize harsh legacy male desktop voices
  if (name.includes('david') || name.includes('mark') || name.includes('george') || name.includes('madhur') || name.includes('prabhat') || name.includes('male')) {
    score -= 40;
  }

  return score;
}

export function listSweetVoices(): SpeechSynthesisVoice[] {
  const all = refreshVoices();
  return [...all]
    .filter((v) => v.lang.toLowerCase().startsWith('en') || v.lang.toLowerCase().startsWith('hi'))
    .sort((a, b) => scoreSweetVoice(b) - scoreSweetVoice(a));
}

export function getPreferredVoiceName(): string {
  try { return localStorage.getItem(VOICE_NAME_KEY) ?? ''; } catch { return ''; }
}

export function setPreferredVoiceName(name: string) {
  try {
    if (name) localStorage.setItem(VOICE_NAME_KEY, name);
    else localStorage.removeItem(VOICE_NAME_KEY);
  } catch { /* ignore */ }
}

function pickSweetestVoice(): SpeechSynthesisVoice | null {
  const list = listSweetVoices();
  if (!list.length) return refreshVoices()[0] ?? null;
  const saved = getPreferredVoiceName();
  if (saved) {
    const exact = list.find((v) => v.name === saved);
    if (exact) return exact;
  }
  return list[0];
}

export function pickFunnyLine(): string {
  let idx = Math.floor(Math.random() * FUNNY_LINES.length);
  if (idx === lastFunnyIdx && FUNNY_LINES.length > 1) {
    idx = (idx + 1) % FUNNY_LINES.length;
  }
  lastFunnyIdx = idx;
  return FUNNY_LINES[idx];
}

export function getVoiceMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export function setVoiceMuted(muted: boolean) {
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
  if (muted && isSpeechSupported()) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
  try { window.dispatchEvent(new Event(VOICE_MUTE_EVENT)); } catch { /* ignore */ }
}

/** Unlock Web Speech synthesis on a user gesture and warm up voice list. */
export function unlockSpeech() {
  if (!isSpeechSupported() || getVoiceMuted()) return;
  try {
    refreshVoices();
    const u = new SpeechSynthesisUtterance('');
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

/** Clean text so the voice sounds natural, warm, and never reads emojis or symbols. */
function polishSpeechText(raw: string): string {
  return raw
    .replace(/[*_`#→←✓•✨🎉😂🔥🛡️🔊🔇🪙🎡🍽️📍⏱️₹]/g, ' ')
    .replace(/₹\s*(\d+)/g, '$1 rupees')
    .replace(/\s*\/\s*/g, ' ya ')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\.\.\./g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Speak text in a warm, sweet, natural voice (never overlaps prior speech). */
export function speakText(text: string, opts?: { force?: boolean; rate?: number; pitch?: number }) {
  if (!isSpeechSupported()) return;
  if (!opts?.force && getVoiceMuted()) return;
  const clean = polishSpeechText(text);
  if (!clean) return;

  const doSpeak = () => {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      const voice = pickSweetestVoice();
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = 'en-IN';
      }
      // Sweet, calm, warm, slightly cheerful human cadence
      const isNatural = voice?.name.toLowerCase().includes('natural') || voice?.name.toLowerCase().includes('google');
      u.rate = opts?.rate ?? (isNatural ? 0.96 : 0.93);
      u.pitch = opts?.pitch ?? (isNatural ? 1.05 : 1.08);
      u.volume = 1.0;
      window.speechSynthesis.speak(u);
    } catch { /* ignore */ }
  };

  // If voices haven't finished loading yet in Chrome/Edge, wait briefly (max 250ms)
  if (!refreshVoices().length) {
    setTimeout(doSpeak, 220);
  } else {
    doSpeak();
  }
}

export function stopSpeaking() {
  if (!isSpeechSupported()) return;
  try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
}

export function queueWelcomeWish(name: string, isSignup: boolean) {
  try {
    sessionStorage.setItem(WELCOME_KEY, JSON.stringify({ name, isSignup }));
  } catch { /* ignore */ }
}

export function consumeWelcomeWish(): { name: string; isSignup: boolean } | null {
  try {
    const raw = sessionStorage.getItem(WELCOME_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(WELCOME_KEY);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function welcomeMessage(userName: string, isSignup: boolean): string {
  const first = (userName || 'Friend').trim().split(/\s+/)[0];
  if (isSignup) {
    return `Welcome to Twiggy Genie, ${first}! Aapka account ban gaya hai. Ab allergy-safe aur tasty khaane ki zimmedari meri!`;
  }
  return `Welcome back, ${first}! Kya khaane ka mood hai aaj? Main hoon Twiggy Genie, bataiye kya order karein?`;
}

export function orderConfirmMessage(userName: string, restaurantName: string, eta: number): string {
  const first = (userName || 'Friend').trim().split(/\s+/)[0];
  return `Badhai ho ${first}! Aapka order ${restaurantName} se confirm ho gaya hai. Lagbhag ${eta || 28} minute mein pahunch jayega!`;
}

export function orderMilestoneMessage(status: string, remainingMins: number): string | null {
  const st = status.toLowerCase();
  if (st.includes('deliver')) return 'Aapka order deliver ho gaya hai. Enjoy your meal!';
  if (remainingMins > 0 && remainingMins <= 5) {
    return 'Bas 5 minute aur! Rider paas hi pahunch gaya hai, plate ready rakhiye.';
  }
  if (st.includes('out') || st.includes('way')) {
    return `Rider raste mein hai! Lagbhag ${Math.max(remainingMins, 5)} minute mein order pahunch jayega.`;
  }
  if (st.includes('prepar')) {
    return `Update: Aapka khaana ban raha hai, lagbhag ${Math.max(remainingMins, 10)} minute aur lagenge.`;
  }
  if (st.includes('accept')) {
    return 'Great news! Kitchen ne aapka order accept kar liya hai.';
  }
  return null;
}

export function buildSmartAdvice(profile: Profile | null): string {
  const hour = new Date().getHours();
  const budget = profile?.budget ?? 350;
  const veg = profile?.vegetarian ?? (profile?.diet === 'veg' || profile?.diet === 'jain');
  const nutFree = (profile?.excludedAllergens ?? []).some((a) => a.toLowerCase().includes('nut'));
  const safety = nutFree ? 'bilkul nut-free' : veg ? '100% veg' : 'aapke taste ke hisaab se';

  if (hour >= 5 && hour < 11) {
    return `Subah ka time hai! Ek garam aloo paratha ya masala chai kaisa rahega? Budget ${budget} rupees ke andar ${safety} options ready hain!`;
  }
  if (hour >= 11 && hour < 16) {
    return `Lunch ka time ho gaya! Ek wholesome ${veg ? 'veg thali ya paneer bowl' : 'biryani ya lunch combo'} order karein, ${safety} aur under ${budget} rupees!`;
  }
  if (hour >= 16 && hour < 20) {
    return `Shaam ki bhookh aa gayi! Garam momos, crispy samosa ya roll try karein, sirf 20 se 25 minute mein ${safety}!`;
  }
  if (hour >= 20 && hour < 23) {
    return `Dinner ready karein? Ek comforting ${veg ? 'dal tadka aur butter naan' : 'curry combo'} mangwa lein, budget ${budget} rupees ke andar ${safety}!`;
  }
  return `Late night study ya chill chal rahi hai? Ek light khichdi ya ${veg ? 'veg roll' : 'wrap'} mangwa lo, pet khush aur neend mast!`;
}
