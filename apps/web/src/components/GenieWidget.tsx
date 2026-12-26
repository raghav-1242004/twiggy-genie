import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { streamChat, type Profile } from '../api';
import { buildSmartAdvice, getVoiceMuted, setVoiceMuted, speakText, VOICE_MUTE_EVENT } from '../voiceAdvisor';
import VoiceButton from './VoiceButton';

type Tab = 'chat' | 'restaurants' | 'map' | 'orders' | 'profile' | 'cart';
type Msg =
  | { kind: 'user'; text: string }
  | { kind: 'assistant'; text: string }
  | { kind: 'tool'; id: string; label: string; done: boolean; isError?: boolean }
  | { kind: 'error'; text: string };

const TOOL_LABELS: Record<string, string> = {
  search_restaurants: 'Searching dishes…',
  get_menu: 'Reading menu…',
  add_to_cart: 'Adding to cart…',
  remove_from_cart: 'Updating cart…',
  view_cart: 'Checking cart…',
  clear_cart: 'Clearing cart…',
  preview_order: 'Preparing order preview…',
  place_order: 'Placing order…',
  cancel_order: 'Cancelling order…',
  track_order: 'Tracking order…',
};

const QUICK_BY_TAB: Record<Tab, string[]> = {
  chat: ['Spicy veg under ₹300', 'Light meal in 25 min'],
  restaurants: ['Top veg dishes under ₹250', 'Fastest delivery near me', 'Build a meal for 2'],
  map: ['Best rated spots in my city', 'Quick snacks under ₹150'],
  cart: ['Check my cart safety', 'Suggest a drink or side', 'Preview my order'],
  orders: ['What is my usual order?', 'Track my active order'],
  profile: ['Check my saved diet & allergies', 'Best meals within my budget'],
};

const SparkleIcon = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="currentColor">
    <path d="M12 2c.6 4.7 2.8 7.5 8 8.3v.4c-5.2.8-7.4 3.6-8 8.3h-.4c-.6-4.7-2.8-7.5-8-8.3v-.4c5.2-.8 7.4-3.6 8-8.3h.4Z" />
    <circle cx="19.5" cy="5.5" r="1.5" />
  </svg>
);

export default function GenieWidget({
  tab,
  profile,
  onToolDone,
  onOpenFullChat,
}: {
  tab: Tab;
  profile: Profile | null;
  onToolDone: () => void;
  onOpenFullChat: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [history, setHistory] = useState<unknown[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeModel, setActiveModel] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [muted, setMuted] = useState(() => getVoiceMuted());
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setMuted(getVoiceMuted());
    window.addEventListener(VOICE_MUTE_EVENT, sync);
    return () => window.removeEventListener(VOICE_MUTE_EVENT, sync);
  }, []);

  function runAdviseMe() {
    const advice = buildSmartAdvice(profile);
    setOpen(true);
    setMessages((m) => [...m, { kind: 'user', text: 'Advise Me ✨' }, { kind: 'assistant', text: advice }]);
    speakText(advice, { force: !muted });
  }

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy, open]);

  if (tab === 'chat') return null;

  const suggestions = QUICK_BY_TAB[tab] ?? QUICK_BY_TAB.restaurants;

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setInput('');
    setVoiceError('');
    setBusy(true);
    setMessages((m) => [...m, { kind: 'user', text }]);
    try {
      const ctx = `User is viewing the "${tab}" page in ${profile?.city ?? 'their city'}.`;
      let spokenBuf = '';
      await streamChat(
        text,
        history,
        (ev) => {
          if (ev.type === 'text') {
            spokenBuf += ev.delta;
            setMessages((m) => {
              const last = m[m.length - 1];
              return last?.kind === 'assistant'
                ? [...m.slice(0, -1), { kind: 'assistant', text: last.text + ev.delta }]
                : [...m, { kind: 'assistant', text: ev.delta }];
            });
          } else if (ev.type === 'tool_call') {
            setMessages((m) => [...m, { kind: 'tool', id: ev.id, label: TOOL_LABELS[ev.name] ?? `Running ${ev.name}…`, done: false }]);
          } else if (ev.type === 'tool_result') {
            setMessages((m) =>
              m.map((x) =>
                x.kind === 'tool' && x.id === ev.id
                  ? { ...x, done: true, isError: ev.isError, label: ev.isError ? 'Blocked / Error' : x.label.replace('…', ' ✓') }
                  : x,
              ),
            );
            onToolDone();
          } else if (ev.type === 'done') {
            setHistory(ev.history);
            if (ev.model) setActiveModel(ev.model);
            if (spokenBuf.trim() && !getVoiceMuted()) speakText(spokenBuf.slice(0, 220));
          } else if (ev.type === 'error') {
            setMessages((m) => [...m, { kind: 'error', text: ev.message }]);
          }
        },
        undefined,
        ctx,
      );
    } catch (e: any) {
      setMessages((m) => [...m, { kind: 'error', text: e.message ?? 'Agent failed' }]);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  return (
    <>
      <AnimatePresence>
      {open && (
        <motion.section
          className="gw-drawer"
          role="dialog"
          aria-label="Genie AI Assistant"
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <header className="gw-head">
            <div className="gw-head-left">
              <span className="gw-badge" aria-hidden="true"><SparkleIcon size={15} /></span>
              <div>
                <strong>Genie AI Agent</strong>
                <small>{activeModel ? `Live · ${activeModel}` : `Context: ${tab} page`}</small>
              </div>
            </div>
            <div className="gw-head-actions">
              {messages.length > 0 && (
                <button type="button" className="gw-icon-btn" onClick={() => { setMessages([]); setHistory([]); }} title="Clear chat">
                  Clear
                </button>
              )}
              <button type="button" className="gw-icon-btn" onClick={() => { setOpen(false); onOpenFullChat(); }} title="Open full Chat page">
                Expand
              </button>
              <button type="button" className="gw-close" onClick={() => setOpen(false)} aria-label="Close AI assistant">&times;</button>
            </div>
          </header>

          <div className="gw-body" aria-live="polite">
            {messages.length === 0 && (
              <div className="gw-empty">
                <p><strong>Need a quick suggestion?</strong></p>
                <p className="hint">I can search 1,200+ dishes, check your allergies, add items to cart, or preview your order — right from this page.</p>
                <div className="gw-chips">
                  <button type="button" className="gw-chip gw-advise-chip" onClick={runAdviseMe}>
                    <SparkleIcon size={12} />
                    <span>Advise Me (Voice Suggestion)</span>
                  </button>
                  {suggestions.map((s) => (
                    <button key={s} type="button" className="gw-chip" onClick={() => send(s)}>
                      <SparkleIcon size={12} />
                      <span>{s}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => {
              if (m.kind === 'user') return <div key={i} className="gw-msg user">{m.text}</div>;
              if (m.kind === 'assistant') return <div key={i} className="gw-msg bot">{m.text}</div>;
              if (m.kind === 'tool') return <div key={m.id} className={`gw-tool ${m.done ? (m.isError ? 'err' : 'ok') : ''}`}>{m.label}</div>;
              return <p key={i} className="error gw-err" role="alert">{m.text}</p>;
            })}

            {busy && (
              <div className="gw-typing" role="status" aria-label="Thinking">
                <span className="cht-typing-dots" aria-hidden="true"><i /><i /><i /></span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {voiceError && <p className="error gw-voice-err" role="alert">{voiceError}</p>}
          <form className="gw-composer" onSubmit={onSubmit}>
            <input
              type="text"
              value={input}
              onChange={(e) => { setInput(e.target.value); if (voiceError) setVoiceError(''); }}
              placeholder="Ask Genie anything..."
              aria-label="Ask Genie AI Agent"
            />
            <VoiceButton
              label="Voice command for Genie"
              className="gw-mic"
              disabled={busy}
              onTranscript={(text) => { setInput(text); setVoiceError(''); }}
              onError={setVoiceError}
            />
            <button type="submit" className="gw-send" disabled={busy || !input.trim()}>Send</button>
          </form>
        </motion.section>
      )}
      </AnimatePresence>

      <div className="gw-fab-group">
        <button
          type="button"
          className={`gw-mute-fab ${muted ? 'muted' : ''}`}
          onClick={() => setVoiceMuted(!muted)}
          title={muted ? 'Unmute Voice Advisor' : 'Mute Voice Advisor'}
          aria-label={muted ? 'Unmute Voice Advisor' : 'Mute Voice Advisor'}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          className={`gw-fab ${open ? 'open' : ''}`}
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close Genie AI Agent' : 'Ask Genie AI Agent'}
          aria-expanded={open}
        >
          <SparkleIcon size={20} />
          <span>{open ? 'Close' : 'Ask Genie'}</span>
        </motion.button>
      </div>
    </>
  );
}
