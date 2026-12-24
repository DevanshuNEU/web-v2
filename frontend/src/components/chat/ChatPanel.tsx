'use client';

/**
 * ChatPanel — "Chat with Devanshu" conversation body.
 *
 * A real multi-turn conversation that answers in the first person as Devanshu
 * (an AI, disclosed). Premium and strictly monochrome: no chat bubbles, no
 * color, no accent. A calm speaker-grouped thread, a grayscale presence, and a
 * clean composer. Streams /api/concierge with the running thread.
 *
 * Pure black-and-white by construction: it uses only the neutral theme tokens
 * (text / text-secondary / surface / bg / border), never the accent token.
 *
 * This is the reusable body hosted by both the desktop AssistantBubble panel
 * and the mobile AssistantSheet. It carries all of the chat logic; the host
 * provides the chrome (orb / FAB / sheet, close affordance).
 */

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from 'framer-motion';
import { ArrowUp, Square, X, Check, AppWindow } from 'lucide-react';
import { CONCIERGE_COPY, clampMessages, sanitizeVoice } from '@/lib/conciergeContext';
import { contactLinks } from '@/data/aboutMe';
import { useChatStore } from '@/store/chatStore';
import { useOSStore } from '@/store/osStore';
import { useMobileStore } from '@/store/mobileStore';
import { TypingDots, StreamCaret } from '@/components/os/TypingDots';
import { tween } from '@/lib/motion';
import {
  createActionStreamParser,
  describeAction,
  matchLocalIntent,
  actionId,
  type DevAction,
} from '@/lib/devaiActions';
import { runDevAction } from '@/lib/devaiExecute';
import type { ChatAction } from '@/store/chatStore';

const STARTERS = [
  'What do you build?',
  'How is your RAG different?',
  'Show me Overhear working',
  'What roles are you open to?',
] as const;

type Err = null | 'offline' | 'rate_limited' | 'error' | 'stopped';

interface ChatPanelProps {
  /** Render a close affordance in the header (the host wires the action). */
  onClose?: () => void;
  /** Focus the composer when the panel mounts (default true). */
  autoFocusComposer?: boolean;
  /** Render the presence header (default true). */
  showHeader?: boolean;
  /** Which shell hosts the panel, so "Open Contact" opens a window or a phone app. */
  variant?: 'desktop' | 'mobile';
}

export default function ChatPanel({
  onClose,
  autoFocusComposer = true,
  showHeader = true,
  variant = 'desktop',
}: ChatPanelProps) {
  const reduced = useReducedMotion();
  const inputId = useId();
  const messages = useChatStore((s) => s.messages);
  const status = useChatStore((s) => s.status);
  const addUser = useChatStore((s) => s.addUser);
  const startAssistant = useChatStore((s) => s.startAssistant);
  const appendAssistant = useChatStore((s) => s.appendAssistant);
  const setStatus = useChatStore((s) => s.setStatus);
  const setSeed = useChatStore((s) => s.setSeed);
  const addAction = useChatStore((s) => s.addAction);
  const markActionDone = useChatStore((s) => s.markActionDone);

  // Desktop runs an action as it arrives: the window opens beside the chat.
  // The phone shows one app at a time, so there the visitor taps to run it.
  const takeAction = useCallback(
    (action: DevAction) => {
      if (variant === 'mobile') {
        addAction(action, 'pending');
      } else {
        runDevAction(action, 'desktop');
        addAction(action, 'done');
      }
    },
    [variant, addAction],
  );

  const [input, setInput] = useState('');
  const [error, setError] = useState<Err>(null);
  const [copied, setCopied] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const resizeInput = () => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  };

  // Run a completion against the current thread. Used by both send and retry,
  // so retry re-asks the existing question instead of duplicating it.
  const runCompletion = useCallback(async () => {
    // Clear any stale/partial assistant turn left by a previous failed attempt
    // so the thread ends on the user's question.
    const state = useChatStore.getState();
    if (state.messages.at(-1)?.role === 'assistant') state.dropLastAssistant();

    const thread = clampMessages(useChatStore.getState().messages);
    if (thread.length === 0) return;
    setError(null);
    setStatus('thinking');

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch('/api/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: thread }),
        signal: ctrl.signal,
      });
      if (res.status === 503) {
        setStatus('idle');
        setError('offline');
        // No AI, but "show me Overhear" still has one obvious answer.
        const ask = [...useChatStore.getState().messages].reverse().find((m) => m.role === 'user');
        const local = ask ? matchLocalIntent(ask.content) : null;
        if (local) {
          startAssistant();
          setStatus('idle');
          takeAction(local);
        }
        return;
      }
      if (res.status === 429) { setStatus('idle'); setError('rate_limited'); return; }
      if (!res.ok || !res.body) { setStatus('idle'); setError('error'); return; }

      startAssistant();
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const feed = createActionStreamParser();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const { text, actions } = feed(decoder.decode(value, { stream: true }));
        if (text) appendAssistant(text);
        actions.forEach(takeAction);
      }
      setStatus('idle');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') { setStatus('idle'); setError('error'); }
    }
  }, [appendAssistant, setStatus, startAssistant, takeAction]);

  // Stop a reply in flight. A partial answer stays in the thread; a question
  // that never got an answer can be asked again with "Try again".
  const stop = useCallback(() => {
    const wasThinking = useChatStore.getState().status === 'thinking';
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus('idle');
    if (wasThinking) setError('stopped');
  }, [setStatus]);

  const copyEmail = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(contactLinks.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${contactLinks.email}`;
    }
  }, []);

  const openContact = useCallback(() => {
    if (variant === 'mobile') useMobileStore.getState().openApp('contact');
    else {
      useOSStore.getState().openWindow('contact');
      onClose?.();
    }
  }, [variant, onClose]);

  const send = useCallback(
    async (raw: string) => {
      const content = raw.trim();
      if (!content || useChatStore.getState().status !== 'idle') return;
      addUser(content);
      setInput('');
      requestAnimationFrame(resizeInput);
      await runCompletion();
    },
    [addUser, runCompletion],
  );

  // Consume a question handed off from Spotlight or Terminal, on mount and
  // whenever a new one arrives while the DevAI window is already open.
  const pendingSeed = useChatStore((s) => s.seed);
  useEffect(() => {
    if (pendingSeed) { setSeed(null); send(pendingSeed); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingSeed]);

  // Focus the composer on mount when requested.
  useEffect(() => {
    if (autoFocusComposer) taRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the latest turn in view as the thread grows / streams.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }, [messages, status, reduced]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  const canSend = input.trim().length > 0 && status === 'idle';
  const busy = status !== 'idle';
  const empty = messages.length === 0;
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const thinking = status === 'thinking';

  return (
    // `container-type: size` makes the panel its own query container so the
    // empty-state rhythm scales off the panel's OWN height (cqh) — roomy on the
    // full-screen DevAI app, compact in the 380×560 desktop orb — with no
    // breakpoints and no coupling to the host.
    <div className="flex flex-col h-full w-full overflow-hidden text-text [container-type:size]">
      {/* Presence header */}
      {showHeader && (
        <header className="flex items-center gap-3 px-5 py-4 border-b border-border flex-shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-body font-semibold text-text leading-none">
                Devanshu
              </span>
              <span className="text-caption font-medium text-text-secondary border border-border rounded-[5px] px-1.5 py-0.5">
                AI
              </span>
            </div>
            <div className="text-caption text-text-secondary mt-1.5 transition-colors">
              {busy ? CONCIERGE_COPY.busy : CONCIERGE_COPY.subtitle}
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat"
              className="grid place-items-center w-7 h-7 -mr-1 rounded-full text-text-secondary hover:text-text hover:bg-border/50 transition-colors flex-shrink-0"
            >
              <X size={16} strokeWidth={2.25} />
            </button>
          )}
        </header>
      )}

      <div className="sr-only" role="status">{thinking ? CONCIERGE_COPY.thinking : ''}</div>

      {/* Thread. aria-busy holds announcements while a reply streams, so
          screen readers hear the finished answer once, not every chunk. */}
      <div
        role="log"
        aria-live="polite"
        aria-busy={busy}
        aria-label="Conversation"
        className="flex-1 min-h-0 overflow-auto"
      >
        {empty ? (
          <EmptyState reduced={!!reduced} onPick={send} />
        ) : (
          <div className="px-5 py-6 space-y-7">
            {messages.map((m, i) => {
              if (m.role === 'user') {
                return (
                  <div key={i} className="space-y-1.5">
                    <div className="text-caption font-medium text-text-secondary">
                      You
                    </div>
                    <p className="text-body text-text-secondary whitespace-pre-wrap">
                      {m.content}
                    </p>
                  </div>
                );
              }
              const clean = sanitizeVoice(m.content);
              const paras = clean.split(/\n{2,}/).filter(Boolean);
              const isLast = i === messages.length - 1;
              const streaming = isLast && status === 'streaming';
              return (
                <div key={i} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-caption font-medium text-text-secondary">
                      Devanshu
                    </span>
                  </div>
                  <div className="text-body text-text space-y-3 max-w-[64ch]">
                    {clean.length === 0 && streaming ? (
                      <TypingDots reduced={!!reduced} />
                    ) : (
                      paras.map((p, pi) => (
                        <motion.p
                          key={pi}
                          initial={reduced ? false : { opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={tween.base}
                          className="whitespace-pre-wrap"
                        >
                          {p}
                          {streaming && pi === paras.length - 1 && <StreamCaret reduced={!!reduced} />}
                        </motion.p>
                      ))
                    )}
                  </div>
                  {m.actions && m.actions.length > 0 && (
                    <ActionRows
                      actions={m.actions}
                      onRun={(ai, a) => {
                        runDevAction(a, variant);
                        markActionDone(i, ai);
                      }}
                    />
                  )}
                </div>
              );
            })}
            {thinking && (
              <div className="space-y-2">
                <span className="text-caption font-medium text-text-secondary">Devanshu</span>
                <div className="text-body">
                  <TypingDots reduced={!!reduced} />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Error / composer. The bottom safe-area inset keeps the input clear of
          the iOS home indicator on the full-screen surface; it resolves to 0 in
          the desktop orb, so the same tree is correct in both hosts. */}
      <div className="flex-shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 border-t border-border">
        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 pb-2 text-ui text-text-secondary">
            <span className="basis-full">
              {error === 'offline' && CONCIERGE_COPY.offline}
              {error === 'rate_limited' && CONCIERGE_COPY.rateLimited}
              {error === 'error' && CONCIERGE_COPY.error}
              {error === 'stopped' && 'Stopped before an answer came back.'}
            </span>
            {error !== 'offline' && lastUser && (
              <button type="button" onClick={runCompletion} className={errAction}>
                Try again
              </button>
            )}
            {(error === 'offline' || error === 'error') && (
              <>
                <button type="button" onClick={copyEmail} className={errAction}>
                  {copied ? 'Email copied' : 'Copy email'}
                </button>
                <button type="button" onClick={openContact} className={errAction}>
                  Open Contact
                </button>
              </>
            )}
          </div>
        )}
        <label htmlFor={inputId} className="block px-1 pb-1.5 text-caption font-medium text-text-secondary">
          {CONCIERGE_COPY.composerLabel}
        </label>
        <form
          onSubmit={(e) => { e.preventDefault(); send(input); }}
          className="flex items-end gap-2 rounded-2xl border border-border bg-surface px-3 py-2 transition-colors focus-within:border-text-secondary"
        >
          <textarea
            id={inputId}
            ref={taRef}
            value={input}
            onChange={(e) => { setInput(e.target.value); resizeInput(); }}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Ask Devanshu anything"
            spellCheck={false}
            data-no-focus-ring
            // 16px on the phone so iOS Safari never zooms on focus; the body
            // size in a desktop window.
            className={`flex-1 bg-transparent resize-none outline-none ${variant === 'mobile' ? 'text-[16px]' : 'text-body'} text-text placeholder:text-text-secondary leading-relaxed py-1.5 max-h-32`}
          />
          {busy ? (
            <button
              type="button"
              onClick={stop}
              aria-label="Stop reply"
              className="grid place-items-center w-8 h-8 rounded-full flex-shrink-0 bg-text text-bg transition-all active:scale-95"
            >
              <Square size={12} strokeWidth={0} fill="currentColor" />
            </button>
          ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send"
            className={`grid place-items-center w-8 h-8 rounded-full flex-shrink-0 transition-all active:scale-95 ${
              canSend ? 'bg-accent-fill text-on-accent' : 'bg-border/60 text-text-secondary cursor-not-allowed'
            }`}
          >
            <ArrowUp size={16} strokeWidth={2.5} />
          </button>
          )}
        </form>
      </div>
    </div>
  );
}

const errAction = 'underline underline-offset-2 hover:text-text transition-colors';

/**
 * What DevAI did to the OS in this reply, one row per action. A run action
 * says so and can be run again; a pending one (phone) is a button that runs
 * it. Monochrome like the rest of the panel.
 */
function ActionRows({
  actions,
  onRun,
}: {
  actions: ChatAction[];
  onRun: (index: number, action: DevAction) => void;
}) {
  const base = useId();
  return (
    <ul aria-label="Actions" className="flex flex-col gap-2 pt-1">
      {actions.map(({ action, status }, ai) => {
        const label = describeAction(action);
        const doneId = `${base}-action-${ai}`;
        return (
          <li
            key={actionId(action)}
            data-testid="devai-action"
            data-action={actionId(action)}
            data-status={status}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ui"
          >
            {status === 'done' ? (
              <>
                <span id={doneId} className="inline-flex items-center gap-2 text-text">
                  <Check size={14} aria-hidden className="shrink-0 text-text-secondary" />
                  {label.done}
                </span>
                <button
                  type="button"
                  onClick={() => onRun(ai, action)}
                  className="min-h-11 px-1 text-text-secondary underline underline-offset-2 hover:text-text transition-colors"
                  aria-describedby={doneId}
                >
                  Open again
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onRun(ai, action)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-text transition-colors hover:border-text-secondary"
              >
                <AppWindow size={14} aria-hidden className="shrink-0 text-text-secondary" />
                {label.todo}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function EmptyState({ reduced, onPick }: { reduced: boolean; onPick: (q: string) => void }) {
  // The shell curve on the base token for the entrance; the children stagger
  // in just behind the container. Reduced-motion drops all movement and shows
  // everything at rest.
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={tween.base}
      // Editorial, calm: a single left-aligned column that sits a fluid distance
      // from the top (off-centre reads as a real surface, not a cramped sheet),
      // with rhythm that opens up on the full-screen app and tightens in the orb
      // via cqh — the panel is its own size container.
      className="flex min-h-full flex-col justify-start px-6 pt-[clamp(1rem,6cqh,3rem)] pb-6 gap-[clamp(1rem,3cqh,1.5rem)]"
    >
      <div className="space-y-[clamp(0.5rem,1.5cqh,0.75rem)]">
        <motion.p
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...tween.base, delay: reduced ? 0 : 0.04 }}
          className="text-lead font-medium text-text text-balance"
        >
          Ask me anything about what I build.
        </motion.p>
        <motion.p
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...tween.base, delay: reduced ? 0 : 0.09 }}
          className="text-ui text-text-secondary max-w-[42ch]"
        >
          Pick a question, or ask me to open a project.
        </motion.p>
      </div>

      <div className="flex flex-col items-stretch border-b border-border">
        {STARTERS.map((s, i) => (
          <motion.button
            key={s}
            type="button"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...tween.base, delay: reduced ? 0 : 0.14 + i * 0.05 }}
            onClick={() => onPick(s)}
            className="flex w-full items-center border-t border-border px-1 py-3 text-left text-body text-text-secondary transition-[color,background-color] duration-fast ease-out hover:bg-text/[0.04] hover:text-text focus-visible:-outline-offset-2"
          >
            {s}
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}
