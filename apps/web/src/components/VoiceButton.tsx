import { useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export default function VoiceButton({
  onTranscript,
  onError,
  label = 'Voice search',
  lang = 'en-IN',
  className = '',
  disabled = false,
}: {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError?: (msg: string) => void;
  label?: string;
  lang?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const [supported] = useState(() => typeof window !== 'undefined' && !!getSpeechCtor());
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const cbRef = useRef(onTranscript);
  cbRef.current = onTranscript;

  useEffect(() => {
    return () => {
      try { recRef.current?.stop(); } catch { /* ignore */ }
    };
  }, []);

  function toggle() {
    if (disabled) return;
    if (!supported) {
      onError?.('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    if (listening) {
      try { recRef.current?.stop(); } catch { /* ignore */ }
      return;
    }
    const Ctor = getSpeechCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
    };
    rec.onerror = (e) => {
      setListening(false);
      recRef.current = null;
      if (e.error === 'no-speech') return;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        onError?.('Microphone permission denied. Please allow mic access in your browser.');
      } else {
        onError?.(`Voice input error (${e.error}). Please try again.`);
      }
    };
    rec.onresult = (e) => {
      let text = '';
      let isFinal = true;
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
        if (!e.results[i].isFinal) isFinal = false;
      }
      if (text.trim()) cbRef.current(text.trim(), isFinal);
    };
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
      recRef.current = null;
      onError?.('Could not start voice input. Please try again.');
    }
  }

  return (
    <button
      type="button"
      className={`voice-btn ${listening ? 'listening' : ''} ${className}`.trim()}
      onClick={toggle}
      disabled={disabled}
      aria-label={listening ? 'Stop voice input' : label}
      aria-pressed={listening}
      title={supported ? (listening ? 'Listening… click to stop' : `${label} (${lang})`) : 'Voice input requires Chrome or Edge'}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="2" width="6" height="12" rx="3" />
        <path d="M5 10a7 7 0 0 0 14 0" />
        <line x1="12" y1="17" x2="12" y2="22" />
        <line x1="8" y1="22" x2="16" y2="22" />
      </svg>
      {listening && <span className="voice-dot" aria-hidden="true" />}
    </button>
  );
}
