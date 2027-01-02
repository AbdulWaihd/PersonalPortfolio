import { useCustomization } from '../lib/CustomizationContext';
import { cancelAudio, openVoiceConversation, speak } from '../lib/voicePlayback';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, X } from 'lucide-react';
import { answer, type Knowledge } from '../lib/portfolioAnswers';

interface Recognition {
  lang: string;
  start(): void;
  abort(): void;
  onstart: () => void;
  onspeechstart: () => void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
}
type SpeechWindow = Window & Partial<Record<'SpeechRecognition' | 'webkitSpeechRecognition', new () => Recognition>>;
type Turn = { question: string; text: string; slug?: string };
const listenWindowMs = 8000;

export function AskWahid({ data, actions, available = true }: {
  data: Knowledge; actions?: ReactNode; available?: boolean;
}) {
  const { voice, copy } = useCustomization();
  const { assistantEnabled, enabled, greeting } = voice;
  const browser = window as SpeechWindow;
  const Recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const conversationId = useId();
  const conversationButton = useRef<HTMLButtonElement>(null);
  const conversation = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const conversationOpen = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const mic = useRef<Recognition | null>(null);
  const silenceTimer = useRef<number | undefined>(undefined);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [muted, setMuted] = useState(false);
  const [status, setStatus] = useState('');

  const [voiceActive, setVoiceActive] = useState(false);
  const handsFree = useRef(false);
  const submitSpeech = useRef<(question: string, fromMic: boolean) => Promise<void>>(async () => {});
  const pending = useRef<AbortController | null>(null);

  const clearSilenceTimer = useCallback(() => {
    window.clearTimeout(silenceTimer.current);
    silenceTimer.current = undefined;
  }, []);

  // End the current turn without switching off the hands-free conversation.
  const stopTurn = useCallback(() => {
    clearSilenceTimer();
    pending.current?.abort();
    pending.current = null;
    const current = mic.current;
    mic.current = null;
    current?.abort();
    cancelAudio();
    window.kineticVoice?.stop();
  }, [clearSilenceTimer]);

  const pauseVoice = useCallback((message = '') => {
    handsFree.current = false;
    stopTurn();
    setVoiceActive(false);
    setStatus(message);
  }, [stopTurn]);

  const closeConversation = useCallback(() => {
    conversationOpen.current = false;
    pauseVoice();
    setExpanded(false);
    setTurns([]);
    setDraft('');
  }, [pauseVoice]);

  const startListening = useCallback(() => {
    if (!Recognizer || !handsFree.current || !conversationOpen.current || document.hidden || mic.current) return;
    const fail = (error?: string) => pauseVoice(error === 'no-speech'
      ? 'No question heard. Tap the mic to resume.'
      : 'Voice input unavailable. Check microphone permission, tap the mic to try again, or type below.');
    try {
      const session = new Recognizer();
      let transcript = '';
      mic.current = session;
      session.lang = 'en-IN';
      session.onstart = () => {
        if (mic.current !== session) return;
        setStatus('Listening. You have 8 seconds to start speaking.');
        clearSilenceTimer();
        silenceTimer.current = window.setTimeout(() => {
          if (mic.current === session) pauseVoice('No question heard. Tap the mic to resume.');
        }, listenWindowMs);
      };
      session.onspeechstart = () => {
        if (mic.current !== session) return;
        clearSilenceTimer();
        setStatus('Listening…');
      };
      session.onresult = event => {
        if (mic.current !== session) return;
        clearSilenceTimer();
        transcript = event.results[0]?.[0]?.transcript.trim() ?? '';
      };
      session.onerror = event => { if (mic.current === session) fail(event.error); };
      session.onend = () => {
        if (mic.current !== session) return;
        clearSilenceTimer();
        mic.current = null;
        if (transcript) void submitSpeech.current(transcript, true);
        else pauseVoice('No question heard. Tap the mic to resume.');
      };
      setStatus('Opening microphone…');
      session.start();
    } catch {
      fail();
    }
  }, [Recognizer, clearSilenceTimer, pauseVoice]);

  useEffect(() => {
    function open(event: Event) {
      if (!available || !assistantEnabled || (conversationOpen.current && handsFree.current)) return;
      stopTurn();
      conversationOpen.current = true;
      setExpanded(true);
      handsFree.current = Boolean(Recognizer);
      setVoiceActive(handsFree.current);
      if (muted || !enabled) {
        startListening();
        return;
      }

      if (handsFree.current) setStatus('Greeting… The mic starts after the greeting.');
      if (event instanceof CustomEvent && event.detail?.animateGreeting && window.kineticVoice) {
        window.kineticVoice.intro(played => {
          if (played) startListening();
          else speak(greeting, 'greeting', startListening);
        });
      } else {
        speak(greeting, 'greeting', startListening);
      }
    }
    function pause() {
      if (conversationOpen.current) pauseVoice();
    }
    window.addEventListener('wahid:ask', open);
    window.addEventListener('wahid:pause', pause);
    return () => {
      window.removeEventListener('wahid:ask', open);
      window.removeEventListener('wahid:pause', pause);
    };
  }, [Recognizer, assistantEnabled, available, enabled, greeting, muted, pauseVoice, startListening, stopTurn]);
  useEffect(() => {
    function hide() {
      if (document.hidden) pauseVoice();
    }
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      handsFree.current = false;
      stopTurn();
    };
  }, [pauseVoice, stopTurn]);
  useEffect(() => {
    if (!assistantEnabled || !available) closeConversation();
  }, [assistantEnabled, available, closeConversation]);
  useEffect(() => {
    if (expanded) conversation.current?.scrollIntoView?.({ block: 'nearest' });
  }, [expanded]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);

  async function ask(input: string, fromMic = false) {
    const question = input.trim().slice(0, 400);
    if (!question) return;
    if (fromMic) stopTurn();
    else pauseVoice();
    setStatus('');
    let ticket: string | undefined;
    const reply = answer(question, data, turns.at(-1)?.slug);
    const controller = new AbortController();
    pending.current = controller;
    setStatus('Thinking…');
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('/ask', {
        method: 'POST', credentials: 'omit', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, voice: !muted && enabled, history: turns.slice(-2).map(({ question, text }) => ({ question, text })) }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (typeof result.text !== 'string' || !result.text.trim()) throw new Error();
      if (pending.current !== controller) return;
      reply.text = result.text;
      ticket = result.voiceId;
      setStatus('');
    } catch {
      if (pending.current !== controller) return;
      setStatus('AI unavailable. Showing a local answer.');
    } finally {
      clearTimeout(timeout);
      if (pending.current === controller) pending.current = null;
    }
    setTurns([...turns.slice(-19), { question, ...reply }]);
    setDraft(current => current === question ? '' : current);
    if (!muted && enabled) {
      if (handsFree.current) setStatus('Speaking…');
      speak(reply.text, ticket, startListening);
    } else {
      startListening();
    }
  }
  useEffect(() => { submitSpeech.current = ask; });

  function toggleVoice() {
    if (handsFree.current) {
      pauseVoice();
      return;
    }
    stopTurn();
    handsFree.current = true;
    setVoiceActive(true);
    startListening();
  }

  function dismissConversation() {
    closeConversation();
    conversationButton.current?.focus();
  }

  return <>
    <div className="mt-7 flex flex-wrap items-center gap-3">
      {assistantEnabled && <button ref={conversationButton} type="button" className="btn-pill border-[var(--purple)] text-[var(--purple-deep)]"
        aria-expanded={expanded} aria-controls={expanded ? conversationId : undefined}
        onClick={() => expanded ? closeConversation() : openVoiceConversation()}>{copy('assistantButton')}</button>}
      {actions}
    </div>
    {assistantEnabled && expanded && <section ref={conversation} id={conversationId}
      aria-label={copy('assistantButton')} className="studio-card mt-5 max-w-[32rem] scroll-mt-24 p-4 text-sm sm:p-5">
      <header className="flex items-center gap-3">
        <strong className="mr-auto text-lg">{copy('assistantButton')}</strong>
        {enabled && (window.Audio || window.speechSynthesis) && <button aria-label={muted ? 'Enable voice' : 'Mute voice'} onClick={() => {
          pauseVoice(); setMuted(!muted);
        }}>{muted ? <VolumeX /> : <Volume2 />}</button>}
        <button type="button" aria-label="Close conversation" onClick={dismissConversation}><X /></button>
      </header>
      <div role="log" ref={log} className="my-4 max-h-40 space-y-3 overflow-y-auto break-words leading-relaxed">
        <p>{greeting}</p>
        {turns.map(({ question, text }, i) => <div key={i}>
          <p className="mb-2 ml-auto w-fit max-w-[90%] rounded-2xl bg-violet-700 px-3 py-2 text-white">{question}</p>
          <p>{text}</p>
        </div>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {['How did you build this website?', 'Which is your best project?', 'Your education?'].map(q =>
          <button className="rounded-xl bg-violet-50 px-3 py-2 text-xs text-violet-900" key={q} onClick={() => ask(q)}>{q}</button>)}
      </div>
      <form className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-300 p-3"
        onSubmit={e => { e.preventDefault(); ask(draft); }}>
        <input className="min-w-0 flex-1 text-base" aria-label="Question" placeholder="Ask a question…" maxLength={400}
          value={draft} onChange={e => {
            if (handsFree.current) pauseVoice();
            setDraft(e.target.value);
          }} />
        {Recognizer && <button type="button" aria-label={voiceActive ? 'Pause voice conversation' : 'Ask by voice'} onClick={toggleVoice}>
          {voiceActive ? <MicOff /> : <Mic />}
        </button>}
        <button aria-label="Send question" className="text-violet-700" disabled={!draft.trim()}><Send /></button>
      </form>
      <p role="status" className="mt-2 text-xs text-slate-600">{status || (Recognizer
        ? 'Tap the mic to start voice conversation. Your browser may send audio to its speech service.'
        : 'Voice input unavailable in this browser. Type a question instead.')}</p>
    </section>}
  </>;
}
