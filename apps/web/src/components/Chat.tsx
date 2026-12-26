import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, watchOrders, streamChat, type Profile } from '../api';
import { getDishImage } from '../dishImages';
import ToolCall, { type ToolEntry } from './ToolCall';
import VoiceButton from './VoiceButton';

interface DishCard {
  id: number;
  name: string;
  restaurant: string;
  price_rupees: number;
  eta_min: number;
  is_veg: boolean;
}

type Entry =
  | { kind: 'user'; text: string }
  | { kind: 'assistant'; text: string }
  | { kind: 'tool'; tool: ToolEntry }
  | { kind: 'dishes'; id: string; items: DishCard[] }
  | { kind: 'error'; text: string };

const SUGGESTIONS = [
  {
    text: "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian",
    tag: 'Spicy & Veg',
    icon: 'flame',
  },
  {
    text: 'Kuch halka aur sasta dikhao, 25 minute ke andar',
    tag: 'Light & Fast',
    icon: 'bolt',
  },
  {
    text: 'What is in my cart right now?',
    tag: 'Check Cart',
    icon: 'bag',
  },
] as const;

function SparkleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="currentColor">
      <path d="M12 2c.6 4.7 2.8 7.5 8 8.3v.4c-5.2.8-7.4 3.6-8 8.3h-.4c-.6-4.7-2.8-7.5-8-8.3v-.4c5.2-.8 7.4-3.6 8-8.3h.4Z" />
      <circle cx="19.5" cy="5.5" r="1.5" />
    </svg>
  );
}

function SuggestionIcon({ type }: { type: 'flame' | 'bolt' | 'bag' }) {
  if (type === 'flame') {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      </svg>
    );
  }
  if (type === 'bolt') {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

function extractDishes(toolName: string, resultText: string, isError: boolean): DishCard[] {
  if (isError || (toolName !== 'search_restaurants' && toolName !== 'get_menu')) return [];
  try {
    const parsed = JSON.parse(resultText);
    const list = Array.isArray(parsed?.items) ? parsed.items : [];
    const fallbackRestaurant = parsed?.restaurant?.name ?? '';
    return list
      .filter((i: any) => i && typeof i.id === 'number' && typeof i.name === 'string' && typeof i.price_rupees === 'number')
      .slice(0, 4)
      .map((i: any) => ({
        id: i.id,
        name: i.name,
        restaurant: i.restaurant ?? fallbackRestaurant,
        price_rupees: i.price_rupees,
        eta_min: typeof i.eta_min === 'number' ? i.eta_min : (parsed?.restaurant?.delivery_min ?? 25),
        is_veg: Boolean(i.is_veg),
      }));
  } catch {
    return [];
  }
}

// Minimal formatting for the model's replies: **bold**, "- " bullets, blank-line paragraphs. No HTML is ever injected.
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>));
}
function Prose({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { blocks.push(<ul key={blocks.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>); list = []; } };
  for (const line of text.split('\n')) {
    const m = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(line);
    if (m) list.push(m[1]);
    else { flush(); if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line)}</p>); }
  }
  flush();
  return <div className="prose">{blocks}</div>;
}

const rs = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

export default function Chat({
  profile,
  onToolDone,
  initialPrompt,
  onClearInitialPrompt,
}: {
  profile: Profile | null;
  onToolDone: () => void;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [history, setHistory] = useState<unknown[]>([]);
  const [input, setInput] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [busy, setBusy] = useState(false);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [addedIds, setAddedIds] = useState<Record<number, boolean>>({});
  const [openWhyIds, setOpenWhyIds] = useState<Record<number, boolean>>({});
  const [addError, setAddError] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [entries, busy]);

  // Auto-expand textarea height cleanly.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  async function quickAdd(dish: DishCard) {
    setAddingId(dish.id);
    setAddError('');
    try {
      await api.addCartItem(dish.id, 1);
      setAddedIds((prev) => ({ ...prev, [dish.id]: true }));
      onToolDone();
      setTimeout(() => {
        setAddedIds((prev) => {
          const next = { ...prev };
          delete next[dish.id];
          return next;
        });
      }, 1800);
    } catch (e: any) {
      setAddError(e.message ?? `Could not add ${dish.name}`);
    } finally {
      setAddingId(null);
    }
  }

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setInput('');
    setVoiceError('');
    setAddError('');
    setBusy(true);
    setEntries((e) => [...e, { kind: 'user', text }]);
    try {
      await streamChat(text, history, (ev) => {
        if (ev.type === 'text') {
          setEntries((e) => {
            const last = e[e.length - 1];
            return last?.kind === 'assistant'
              ? [...e.slice(0, -1), { kind: 'assistant', text: last.text + ev.delta }]
              : [...e, { kind: 'assistant', text: ev.delta }];
          });
        } else if (ev.type === 'tool_call') {
          setEntries((e) => [...e, { kind: 'tool', tool: { id: ev.id, name: ev.name, args: ev.args } }]);
        } else if (ev.type === 'tool_result') {
          setEntries((e) => {
            const matchedTool = e.find((x) => x.kind === 'tool' && x.tool.id === ev.id);
            const toolName = matchedTool && matchedTool.kind === 'tool' ? matchedTool.tool.name : '';
            const updated = e.map((x) =>
              x.kind === 'tool' && x.tool.id === ev.id
                ? { kind: 'tool' as const, tool: { ...x.tool, result: ev.result, isError: ev.isError } }
                : x,
            );
            const dishes = extractDishes(toolName, ev.result, ev.isError);
            if (dishes.length > 0) {
              return [...updated, { kind: 'dishes' as const, id: `dishes-${ev.id}`, items: dishes }];
            }
            return updated;
          });
          onToolDone();
        } else if (ev.type === 'done') setHistory(ev.history);
        else if (ev.type === 'error') setEntries((e) => [...e, { kind: 'error', text: ev.message }]);
      });
    } catch (err: any) {
      setEntries((e) => [...e, { kind: 'error', text: err.message ?? 'Something went wrong' }]);
    } finally {
      setBusy(false);
    }
  }

  function resetChat() {
    if (busy) return;
    setEntries([]);
    setHistory([]);
    setAddError('');
    setVoiceError('');
  }

  const onSubmit = (e: FormEvent) => { e.preventDefault(); send(input); };

  useEffect(() => {
    if (initialPrompt && !busy) {
      send(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt, busy, onClearInitialPrompt]);

  const [live, setLive] = useState<Record<number, string>>({});
  useEffect(() => watchOrders((e) => setLive((l) => ({ ...l, [e.order_id]: e.status }))), []);

  const safetyRuleSummary = profile
    ? [profile.vegetarian && 'Veg', ...profile.excludedAllergens.map((a) => `No ${a.replace('_', ' ')}`)].filter(Boolean)
    : [];

  return (
    <section className="cht-pane" aria-label="Chat with Genie">
      {/* Subtle Chat Header */}
      <header className="cht-head">
        <div className="cht-head-left">
          <img src="/twiggy-logo.png" alt="Twiggy Genie" className="cht-logo-img" />
          <div>
            <strong>Twiggy Genie</strong>
            <span className="cht-head-sub">
              {safetyRuleSummary.length > 0 ? `Safety active: ${safetyRuleSummary.join(' · ')}` : 'AI Food Assistant'}
            </span>
          </div>
        </div>
        {entries.length > 0 && (
          <button type="button" className="cht-new-btn" disabled={busy} onClick={resetChat}>
            New chat
          </button>
        )}
      </header>

      <div className="cht-stream" aria-live="polite">
        {Object.entries(live).map(([id, s]) => (
          <div key={id} className="cht-live-pill" role="status">
            <span className="ord-pulse-dot" aria-hidden="true" />
            <span>Order #{id}: {s.replace(/_/g, ' ')}</span>
          </div>
        ))}

        {addError && <p className="error pf-error cht-inline-alert" role="alert">{addError}</p>}

        {entries.length === 0 && (
          <div className="cht-welcome">
            <div className="cht-welcome-badge">
              <SparkleIcon size={14} />
              <span>Your personal food concierge</span>
            </div>
            <h1>{profile ? `Hungry, ${profile.name.split(' ')[0]}?` : 'Hungry?'}</h1>
            <p className="cht-welcome-sub">
              Say it the way you would say it to a friend. Genie searches the menu, skips anything you cannot eat, and fills the cart.
            </p>
            <div className="cht-suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s.text} type="button" className="cht-suggest-card" onClick={() => send(s.text)}>
                  <span className="cht-suggest-icon"><SuggestionIcon type={s.icon} /></span>
                  <span className="cht-suggest-body">
                    <span className="cht-suggest-tag">{s.tag}</span>
                    <span className="cht-suggest-text">{s.text}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {entries.map((e, i) => {
          if (e.kind === 'user') {
            return (
              <div key={i} className="cht-row user">
                <div className="cht-bubble user"><p>{e.text}</p></div>
              </div>
            );
          }
          if (e.kind === 'assistant') {
            return (
              <div key={i} className="cht-row genie">
                <span className="cht-avatar" aria-hidden="true"><SparkleIcon size={14} /></span>
                <div className="cht-bubble genie"><Prose text={e.text} /></div>
              </div>
            );
          }
          if (e.kind === 'tool') return <div key={e.tool.id} className="cht-tool-wrap"><ToolCall tool={e.tool} /></div>;
          if (e.kind === 'dishes') {
            return (
              <div key={e.id} className="cht-dishes-grid" aria-label="Recommended dishes">
                {e.items.map((dish) => {
                  const isAdded = !!addedIds[dish.id];
                  const isAdding = addingId === dish.id;
                  const whyOpen = !!openWhyIds[dish.id];
                  const budgetCap = profile?.budget ?? null;
                  const withinBudget = budgetCap == null || dish.price_rupees <= budgetCap;
                  const allergenText = profile?.excludedAllergens.length
                    ? profile.excludedAllergens.map((a) => `${a.replace('_', ' ')}-free`).join(' & ')
                    : 'No allergen exclusions';
                  return (
                    <article key={dish.id} className="cht-dish-card">
                      <div className="cht-dish-top">
                        <div className="cht-dish-thumb-wrap">
                          <img className="cht-dish-thumb" src={getDishImage(dish.name, dish.is_veg)} alt={dish.name} loading="lazy" />
                          <span className={`vegmark cht-dish-veg ${dish.is_veg ? 'veg' : 'nonveg'}`} role="img" aria-label={dish.is_veg ? 'Vegetarian' : 'Non-vegetarian'} />
                        </div>
                        <div className="cht-dish-info">
                          <strong>{dish.name}</strong>
                          <small>{dish.restaurant}</small>
                        </div>
                      </div>
                      <div className="cht-dish-foot">
                        <span className="cht-dish-meta">{rs(dish.price_rupees)} <span>· {dish.eta_min} min</span></span>
                        <button
                          type="button"
                          className={`cht-add-btn ${isAdded ? 'added' : ''}`}
                          disabled={isAdding}
                          onClick={() => quickAdd(dish)}
                        >
                          {isAdding ? '...' : isAdded ? '✓ Added' : '+ Add'}
                        </button>
                      </div>
                      <div className="cht-why-wrap">
                        <button
                          type="button"
                          className={`cht-why-btn ${whyOpen ? 'open' : ''}`}
                          aria-expanded={whyOpen}
                          onClick={() => setOpenWhyIds((p) => ({ ...p, [dish.id]: !p[dish.id] }))}
                        >
                          <span>✨ Why Genie picked this</span>
                          <span aria-hidden="true">{whyOpen ? '▴' : '▾'}</span>
                        </button>
                        {whyOpen && (
                          <ul className="cht-why-list">
                            <li>✓ {dish.is_veg ? '100% Vegetarian' : 'Matches your diet preference'}</li>
                            <li>✓ {allergenText}</li>
                            <li className={withinBudget ? '' : 'warn'}>
                              {withinBudget
                                ? `✓ ${rs(dish.price_rupees)}${budgetCap != null ? ` — under your ${rs(budgetCap)} budget` : ' — great value'}`
                                : `! ${rs(dish.price_rupees)} — above your ${rs(budgetCap!)} budget`}
                            </li>
                            <li>✓ Arrives in {dish.eta_min} mins</li>
                          </ul>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          }
          return <p key={i} className="error pf-error cht-inline-alert" role="alert">{e.text}</p>;
        })}

        {busy && (
          <div className="cht-row genie">
            <span className="cht-avatar" aria-hidden="true"><SparkleIcon size={14} /></span>
            <div className="cht-typing" role="status" aria-label="Genie is searching">
              <span className="cht-typing-dots" aria-hidden="true"><i /><i /><i /></span>
              <span>Genie is searching…</span>
            </div>
          </div>
        )}
        <div ref={bottom} />
      </div>

      {/* Floating Rounded Composer Dock */}
      <div className="cht-dock-wrap">
        {voiceError && <p className="error cht-voice-err" role="alert">{voiceError}</p>}
        <form className="cht-dock" onSubmit={onSubmit}>
          <textarea
            ref={textareaRef}
            value={input}
            rows={1}
            placeholder="What are you in the mood for?"
            aria-label="Message"
            onChange={(e) => { setInput(e.target.value); if (voiceError) setVoiceError(''); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          <VoiceButton
            label="Speak your craving"
            className="cht-mic-btn"
            disabled={busy}
            onTranscript={(text) => { setInput(text); setVoiceError(''); }}
            onError={setVoiceError}
          />
          <button className="cht-send-btn" disabled={busy || !input.trim()} aria-label="Send message">
            <SendIcon />
            <span>Send</span>
          </button>
        </form>
      </div>
    </section>
  );
}
