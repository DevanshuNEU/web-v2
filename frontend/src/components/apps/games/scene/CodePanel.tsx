'use client';

/**
 * The card a typing game is played on: the text itself, typed in place. An
 * invisible textarea covers the card, so a click or a tap anywhere on it
 * brings up the keyboard. Only one typed character at a time gets through, so
 * a paste, a drop, dictation or an autocorrect swap never counts.
 */

import { useEffect, useId, useLayoutEffect, useRef, type RefObject } from 'react';

/** Phone keyboards type curly quotes and non-breaking spaces. */
export function plainChar(ch: string): string {
  if (ch === '\u2018' || ch === '\u2019') return "'";
  if (ch === '\u201C' || ch === '\u201D') return '"';
  if (ch === '\u00A0') return ' ';
  return ch;
}

/**
 * The one character an input event typed, or null when the event did anything
 * else: several characters at once, a deletion, or an edit in the middle.
 */
export function typedChar(previous: string, value: string, inputType: string): string | null {
  if (/paste|drop|replacement|yank|history/i.test(inputType)) return null;
  if (!value.startsWith(previous)) return null;
  const added = [...value.slice(previous.length)];
  return added.length === 1 ? plainChar(added[0]) : null;
}

export interface CodePanelProps {
  text: string;
  /** How many characters are done. */
  pos: number;
  /** The last key was wrong. */
  miss: boolean;
  /** Where the text comes from, in plain words. */
  from: string;
  count: string;
  hint: string;
  mono: boolean;
  /** Little room, as with a phone keyboard open: smaller type, two lines. */
  compact: boolean;
  /** Barely any room: the lines alone. */
  tight: boolean;
  done: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onChar: (ch: string) => void;
  /** Something arrived that was not a single typed key. */
  onReject: () => void;
  onEscape: () => void;
  onBlur: () => void;
  onFocus: () => void;
}

export default function CodePanel({
  text, pos, miss, from, count, hint, mono, compact, tight, done, inputRef,
  onChar, onReject, onEscape, onBlur, onFocus,
}: CodePanelProps) {
  const previous = useRef('');
  const composing = useRef(false);
  const linesRef = useRef<HTMLPreElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const fullId = useId();

  // Keep the line being typed in view when the card has to scroll.
  useLayoutEffect(() => {
    const lines = linesRef.current;
    const cursor = cursorRef.current;
    if (!lines) return;
    if (!cursor) return;
    lines.scrollTop = Math.max(0, cursor.offsetTop - cursor.offsetHeight * (compact ? 0.25 : 1.5));
  }, [pos, compact, text]);

  useEffect(() => {
    previous.current = '';
    if (inputRef.current) inputRef.current.value = '';
  }, [text, inputRef]);

  const clear = (el: HTMLTextAreaElement) => {
    el.value = '';
    previous.current = '';
  };

  const onInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const native = e.nativeEvent as InputEvent;
    const inputType = native.inputType ?? '';
    const ch = typedChar(previous.current, el.value, inputType);
    if (ch !== null) onChar(ch);
    else if (el.value.length > previous.current.length) onReject();
    previous.current = el.value;
    // Android keyboards compose a word in place; emptying the field mid-word
    // would type it twice. Everywhere else the field starts clean each time.
    if (!composing.current && !native.isComposing) clear(el);
  };

  const current = text[pos];
  const cursorText = current === '\n' ? '\u21B5' : current;
  const caret = miss
    ? 'bg-[#a3301c] text-white underline dark:bg-[#ff9d85] dark:text-[#2a0d06]'
    : mono ? 'bg-text text-bg' : 'bg-accent-fill text-on-accent';

  return (
    <div
      data-testid="code-panel"
      className="relative flex min-h-0 flex-col rounded-[12px] border border-border bg-bg px-4 py-3 shadow-[0_16px_40px_-20px_rgb(0_0_0/0.55)]
                 focus-within:border-accent [@container(min-width:520px)]:px-5"
    >
      <div className={`mb-1 flex-shrink-0 justify-between gap-3 text-caption text-text-secondary ${tight ? 'hidden' : 'flex'}`}>
        <span className="truncate">{from}</span>
        <span className="whitespace-nowrap tabular-nums">{count}</span>
      </div>
      <pre
        ref={linesRef}
        aria-hidden
        data-testid="code-lines"
        className={`relative min-h-0 overflow-hidden whitespace-pre-wrap break-words font-mono text-text-secondary ${
          compact
            ? 'max-h-[44px] text-[14px] leading-[22px]'
            : 'text-[17px] leading-[30px] [@container(max-width:519px)]:text-[18px]'
        }`}
      >
        <span className="text-text">{text.slice(0, pos)}</span>
        {pos < text.length && (
          <span ref={cursorRef} data-testid="cursor" data-miss={miss || undefined} className={`rounded-[3px] py-0.5 ${caret}`}>
            {cursorText}
          </span>
        )}
        {current === '\n' && '\n'}
        {text.slice(pos + 1)}
      </pre>
      <p role="status" className={tight ? 'sr-only' : `min-h-[18px] flex-shrink-0 text-ui text-text-secondary ${compact ? '' : 'mt-2'}`}>
        {hint}
      </p>
      <p id={fullId} data-testid="code-full-text" className="sr-only">{text}</p>
      <textarea
        ref={inputRef}
        aria-label="Type the text shown"
        aria-describedby={fullId}
        readOnly={done}
        tabIndex={done ? -1 : 0}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="enter"
        // 16px keeps iOS from zooming the page on focus.
        className="absolute inset-0 h-full w-full cursor-text resize-none border-0 text-[16px] opacity-0"
        onInput={onInput}
        onPaste={e => { e.preventDefault(); onReject(); }}
        onDrop={e => { e.preventDefault(); onReject(); }}
        onCompositionStart={() => { composing.current = true; }}
        onCompositionEnd={e => { composing.current = false; clear(e.currentTarget); }}
        onKeyDown={e => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          onEscape();
        }}
        onBlur={onBlur}
        onFocus={onFocus}
      />
    </div>
  );
}
