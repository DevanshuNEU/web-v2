'use client';

/**
 * Spotlight: the devOS command layer.
 *
 * Trigger:  Cmd/Ctrl+K, /, the menu bar Search button or the right-click menu
 * Dismiss:  Escape (topmost layer only, lib/escapeStack.ts) / backdrop click
 *
 * Keyboard model: focus stays in the input (a combobox); arrow keys move the
 * active option of the listbox via aria-activedescendant, Enter runs it.
 *
 * Searches apps / projects / skills / writing / commands. Matches come first,
 * so Enter opens the thing you typed; the "Ask Devanshu" row, which hands the
 * query to the DevAI window, sits last and leads only when nothing matches (Cmd/Ctrl+Enter asks
 * from anywhere). Three signature moves:
 *   1. A single sliding "lozenge" (shared `layoutId` element) glides between
 *      rows as the selection moves, the one motion moment.
 *   2. Results group under section headers, the group with the best match first.
 *   3. The idle state offers a curated "Jump to" set so the panel is never an
 *      empty void.
 *
 * Each row leads with the 24px tile of the app it opens (or a document glyph
 * for writing), so an app, a skill and an essay read differently at a glance.
 * Colours flip with the theme via the semantic tokens, so no per-mode
 * branching is needed.
 */

import { useState, useEffect, useRef, useCallback, useMemo, useId } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Search } from 'lucide-react';
import { FileText, Sparkle } from '@phosphor-icons/react';
import AppTile from '@/components/shared/AppTile';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import { useTerminalStore } from '@/store/terminalStore';
import { useHandoffStore } from '@/store/handoffStore';
import { useSpotlightStore } from '@/store/spotlightStore';
import { openAppWindow } from '@/lib/windowFocus';
import { useEscapeLayer } from '@/lib/escapeStack';
import { Z } from '@/lib/zLayers';
import { tween, INSTANT } from '@/lib/motion';
import { useIsMono } from '@/hooks/usePalette';
import {
  searchSpotlight,
  getSpotlightIndex,
  groupResults,
  type SpotlightItem,
} from '@/lib/spotlightIndex';
import {
  CATEGORY_LABEL,
  SUGGESTED_IDS,
  leadingAppType,
} from '@/lib/spotlightPresentation';
import { isPaletteShortcut, isSlashShortcut, isTypingTarget } from '@/lib/shortcuts';

type Row =
  | { key: string; index: number; kind: 'ask'; query: string }
  | { key: string; index: number; kind: 'item'; item: SpotlightItem };

interface Section { header: string; rows: Row[] }

export default function Spotlight() {
  const isOpen = useSpotlightStore(state => state.isOpen);
  const setOpen = useSpotlightStore(state => state.open);
  const setClosed = useSpotlightStore(state => state.close);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SpotlightItem[]>([]);
  const [selIdx, setSelIdx] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  // Whatever had focus before the palette opened gets it back on dismiss.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const listboxId = useId();
  const rowId = (index: number) => `${listboxId}-row-${index}`;
  const openAssistant = useAssistantUiStore(state => state.openAssistant);
  const reduced = useReducedMotion();
  // In the color palette the Ask row's glyph and quote carry the one accent.
  const mono = useIsMono();

  // -- Build sections + a flat row list (the flat list drives keyboard nav). --
  const { sections, flatRows } = useMemo(() => {
    const builtSections: Section[] = [];
    const builtFlat: Row[] = [];
    const push = (header: string, rows: Row[]) => {
      if (!rows.length) return;
      rows.forEach(r => { r.index = builtFlat.length; builtFlat.push(r); });
      builtSections.push({ header, rows });
    };

    const q = query.trim();
    if (q) {
      groupResults(results).forEach(({ category, items }) => {
        push(CATEGORY_LABEL[category], items.map(item => ({ key: item.id, index: 0, kind: 'item' as const, item })));
      });
      push('Ask', [{ key: 'ask', index: 0, kind: 'ask', query: q }]);
    } else {
      const idx = new Map(getSpotlightIndex().map(i => [i.id, i]));
      const rows: Row[] = SUGGESTED_IDS
        .map(id => idx.get(id))
        .filter((i): i is SpotlightItem => Boolean(i))
        .map(item => ({ key: item.id, index: 0, kind: 'item' as const, item }));
      push('Jump to', rows);
    }
    return { sections: builtSections, flatRows: builtFlat };
  }, [query, results]);

  const maxIdx = Math.max(flatRows.length - 1, 0);

  // -- Open / close --
  const open = useCallback(() => { setOpen(); }, [setOpen]);
  const close = useCallback(() => { setClosed(); }, [setClosed]);
  /** Close without running anything: focus goes back where it was. */
  const dismiss = useCallback(() => {
    const back = returnFocusRef.current;
    close();
    if (back && back.isConnected) setTimeout(() => back.focus(), 0);
  }, [close]);

  // -- Reset and focus the input on open, however it was opened --
  useEffect(() => {
    if (!isOpen) return;
    const active = document.activeElement;
    returnFocusRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
    setQuery(''); setResults([]); setSelIdx(0);
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [isOpen]);

  // Esc closes the palette and nothing behind it.
  useEscapeLayer(isOpen, dismiss);

  // -- Action dispatch --
  const handleSelect = useCallback((item: SpotlightItem) => {
    // Give focus back to where it was first, so that element counts as the new
    // window's launcher and closing the window returns there.
    if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus({ preventScroll: true });
    close();
    switch (item.action.type) {
      case 'openApp': openAppWindow(item.action.appType); break;
      case 'openProject':
        useHandoffStore.getState().setPendingProject(item.action.projectKey);
        openAppWindow('projects');
        break;
      case 'openPost':
        useHandoffStore.getState().setPendingPost(item.action.slug);
        openAppWindow('writing');
        break;
      case 'openGame':
        useHandoffStore.getState().setPendingGame(item.action.slug);
        openAppWindow('games');
        break;
      case 'openPage':
        useHandoffStore.getState().setPendingPath(item.action.path);
        openAppWindow('browser');
        break;
      case 'openTerminal':
        useTerminalStore.getState().setPendingCommand(item.action.command);
        openAppWindow('terminal');
        break;
    }
  }, [close]);

  const launchChat = useCallback((q: string) => {
    const question = q.trim();
    close();
    openAssistant(question);
  }, [close, openAssistant]);

  const runRow = useCallback((row: Row) => {
    if (row.kind === 'ask') launchChat(row.query);
    else handleSelect(row.item);
  }, [launchChat, handleSelect]);

  // -- Keyboard --
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaletteShortcut(e)) {
        e.preventDefault();
        if (!e.repeat) { if (isOpen) dismiss(); else open(); }
        return;
      }
      if (!isOpen && isSlashShortcut(e) && !isTypingTarget(e.target)) {
        e.preventDefault();
        open();
        return;
      }
      if (!isOpen) return;
      // Focus stays in the input: Tab would only land on the rows behind the
      // active-descendant highlight, so it is held here.
      if (e.key === 'Tab')       { e.preventDefault(); inputRef.current?.focus(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelIdx(i => Math.min(i + 1, maxIdx)); return; }
      if (e.key === 'ArrowUp')   { e.preventDefault(); setSelIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        if ((e.metaKey || e.ctrlKey) && query.trim()) { launchChat(query); return; }
        const row = flatRows[selIdx]; if (row) runRow(row);
      }
    };
    // Window + capture phase: runs before any app's own key handling, so an
    // app that stops propagation can never swallow the palette shortcut.
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, dismiss, open, flatRows, selIdx, maxIdx, runRow, launchChat, query]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setResults(searchSpotlight(value));
    setSelIdx(0);
  };

  const activeRow = flatRows[selIdx];

  // The list scrolls, so arrowing past its edge has to bring the row along.
  const activeRowId = isOpen && activeRow ? `${listboxId}-row-${activeRow.index}` : null;
  useEffect(() => {
    if (activeRowId) document.getElementById(activeRowId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeRowId]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="cmd-backdrop"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: tween.fast }}
            transition={tween.base}
            onClick={dismiss}
            // One scrim, tinted from the wallpaper's shade, in both themes.
            className="fixed inset-0 bg-[rgb(var(--shade)/0.35)] backdrop-blur-[3px]"
            style={{ zIndex: Z.spotlight }}
          />

          <motion.div
            key="cmd-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Search devOS"
            initial={reduced ? { opacity: 0, x: '-50%', y: '-50%' } : { opacity: 0, x: '-50%', y: '-50%', scale: 0.97 }}
            animate={{ opacity: 1, x: '-50%', y: '-50%', scale: 1 }}
            exit={reduced
              ? { opacity: 0, x: '-50%', y: '-50%', transition: tween.fast }
              : { opacity: 0, x: '-50%', y: '-50%', scale: 0.98, transition: tween.fast }}
            // Opens from the top edge, where the menu bar search sits.
            transition={reduced ? tween.fast : tween.base}
            style={{ transformOrigin: 'center top', zIndex: Z.spotlight + 1 }}
            className="fixed left-1/2 top-[42%] w-[min(92vw,580px)] overflow-hidden rounded-[16px]
                       bg-window shadow-window"
          >
            {/* Input: a combobox that owns focus for the whole session */}
            <div className="flex items-center gap-3 px-4 py-3">
              <Search size={17} strokeWidth={1.75} aria-hidden className="shrink-0 text-text-secondary" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-label="Search apps, projects and writing, or ask"
                aria-expanded="true"
                aria-controls={listboxId}
                aria-autocomplete="list"
                aria-activedescendant={activeRow ? rowId(activeRow.index) : undefined}
                value={query}
                onChange={e => handleQueryChange(e.target.value)}
                placeholder="Search apps, projects and writing, or ask"
                className="flex-1 bg-transparent text-body text-text outline-none placeholder:text-text-secondary"
                data-no-focus-ring
                autoComplete="off"
                spellCheck={false}
              />
              <Hint>esc</Hint>
            </div>

            <div className="h-px bg-border" />

            {/* Results */}
            <div
              id={listboxId}
              role="listbox"
              aria-label="Results"
              className="max-h-[min(56vh,420px)] overflow-auto py-2"
            >
              {sections.map((section, si) => (
                <div key={section.header} role="group" aria-labelledby={`${listboxId}-h-${si}`} className={si > 0 ? 'mt-1' : ''}>
                  <div
                    id={`${listboxId}-h-${si}`}
                    className="select-none px-4 pb-1 pt-2 text-caption font-medium text-text-secondary"
                  >
                    {section.header}
                  </div>
                  {section.rows.map(row => (
                    <RowView
                      key={row.key}
                      id={rowId(row.index)}
                      row={row}
                      selected={row.index === selIdx}
                      reduced={!!reduced}
                      mono={mono}
                      onRun={() => runRow(row)}
                      onHover={() => setSelIdx(row.index)}
                    />
                  ))}
                </div>
              ))}
            </div>

            <div className="h-px bg-border" />

            {/* Action bar */}
            <div className="flex items-center gap-4 px-4 py-2.5 text-caption text-text-secondary">
              <span className="flex items-center gap-1.5"><Hint>↑↓</Hint> navigate</span>
              <span className="flex items-center gap-1.5"><Hint>↵</Hint> open</span>
              {query.trim() && (
                <span className="flex items-center gap-1.5"><Hint>⌘↵</Hint> ask</span>
              )}
              <span className="ml-auto flex items-center gap-1.5"><Hint>esc</Hint> close</span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="shrink-0 rounded border border-border bg-text/[0.04] px-1.5 py-0.5 font-sans text-caption leading-none text-text-secondary">
      {children}
    </kbd>
  );
}

function RowView({ id, row, selected, reduced, mono, onRun, onHover }: {
  id: string; row: Row; selected: boolean; reduced: boolean; mono: boolean; onRun: () => void; onHover: () => void;
}) {
  const isAsk = row.kind === 'ask';
  const tileApp = isAsk ? null : leadingAppType(row.item.action);
  const title = isAsk ? 'Ask Devanshu' : row.item.title;
  const subtitle = isAsk ? 'AI answers as Devanshu' : row.item.subtitle;
  // In the color palette the Ask row carries the single accent; everything else stays ink.
  const askAccent = isAsk && !mono;

  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      onClick={onRun}
      // Keep focus in the input when a row is clicked.
      onMouseDown={e => e.preventDefault()}
      onMouseMove={() => { if (!selected) onHover(); }}
      className="group relative flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left
                 transition-transform duration-fast ease-out active:scale-[0.992]"
    >
      {selected && (
        <motion.div
          layoutId="cmd-selection"
          transition={reduced ? INSTANT : tween.fast}
          className="absolute inset-x-2 inset-y-0 z-0 rounded-lg bg-text/[0.08]"
        />
      )}

      <span aria-hidden data-row-lead className="relative z-10 grid h-6 w-6 shrink-0 place-items-center">
        {tileApp ? (
          <AppTile appType={tileApp} size={24} />
        ) : isAsk ? (
          <Sparkle size={18} weight="fill" className={askAccent ? 'text-accent' : 'text-text-secondary'} />
        ) : (
          <FileText size={20} weight="duotone" className="text-text-secondary" />
        )}
      </span>

      <span className="relative z-10 min-w-0 flex-1">
        <span className="block truncate text-ui font-medium text-text">
          {title}
          {isAsk && <span className={askAccent ? 'text-accent' : 'text-text-secondary'}> “{row.query}”</span>}
        </span>
        <span className="block truncate text-caption text-text-secondary">{subtitle}</span>
      </span>

      {selected && (
        <span aria-hidden className="relative z-10 shrink-0 text-caption text-text-secondary">↵</span>
      )}
    </div>
  );
}
