'use client';

/**
 * Wi-Fi and battery tray menus for the desktop MenuBar.
 *
 * Both look like the system menus they parody: a small panel under the icon,
 * hairline rows. On touch the tray buttons and every row are at least 44px. Esc (topmost layer only) or a click outside closes them.
 * Opening moves focus into the panel; closing with Esc returns it to the
 * tray button. Copy and edge cases live in lib/easterEggs.ts.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Wifi, Lock, BatteryMedium, Check } from 'lucide-react';
import { useOSStore } from '@/store/osStore';
import { useAnalyticsStore } from '@/store/analyticsStore';
import { useTerminalStore } from '@/store/terminalStore';
import { useEscapeLayer } from '@/lib/escapeStack';
import { tween, INSTANT } from '@/lib/motion';
import {
  WIFI_NETWORKS,
  WIFI_WRONG_PASSWORD,
  BATTERY_MINE,
  formatPing,
  measurePing,
  readVisitorBattery,
  visitorBatteryLine,
  isLowBattery,
  type VisitorBattery,
} from '@/lib/easterEggs';

function useTray(egg: string) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const trackEvent = useAnalyticsStore(s => s.trackEvent);

  const toggle = useCallback(() => {
    setOpen(prev => {
      if (!prev) trackEvent('interaction', `Easter egg: ${egg}`, { egg });
      return !prev;
    });
  }, [egg, trackEvent]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    // Move focus to the first row so keyboard users land inside the panel.
    const t = setTimeout(() => {
      const first = ref.current?.querySelector<HTMLElement>('[role="dialog"] button:not([disabled])')
        ?? ref.current?.querySelector<HTMLElement>('[role="dialog"]');
      first?.focus();
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  useEscapeLayer(open, () => {
    setOpen(false);
    buttonRef.current?.focus();
  });

  return { open, setOpen, toggle, ref, buttonRef };
}

function Panel({ open, label, children }: { open: boolean; label: string; children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="false"
          aria-label={label}
          tabIndex={-1}
          // Grows out of its tray button, top right, on the fast token.
          initial={reduced ? false : { opacity: 0, y: -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0, transition: INSTANT } : { opacity: 0, y: -4, scale: 0.98 }}
          transition={tween.fast}
          style={{ transformOrigin: 'top right' }}
          className="absolute right-0 top-7 touch:top-11 w-72 rounded-[10px] bg-window p-1.5 text-ui text-text shadow-window outline-none"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Heading({ children, className = 'px-1.5' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`${className} pt-1 pb-1.5 text-caption font-medium text-text-secondary`}>
      {children}
    </p>
  );
}

function Hairline() {
  return <div className="my-1.5 h-px mx-1.5 bg-border" />;
}

function TrayButton({ label, onClick, expanded, buttonRef, children }: { label: string; onClick: () => void; expanded: boolean; buttonRef: RefObject<HTMLButtonElement | null>; children: ReactNode }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      title={label}
      className={`flex items-center justify-center w-7 h-6 rounded-md cursor-pointer text-on-wall
                 touch:h-11 touch:w-11 touch:shrink-0 transition-colors duration-150 ${expanded ? 'bg-on-wall/15' : 'hover:bg-on-wall/10'}`}
    >
      {children}
    </button>
  );
}

export function WifiTray() {
  const { open, setOpen, toggle, ref, buttonRef } = useTray('wifi');
  const [ping, setPing] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const openWindow = useOSStore(s => s.openWindow);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setHint(null);
    setPing(null);
    measurePing().then(ms => { if (!cancelled) setPing(ms); });
    return () => { cancelled = true; };
  }, [open]);

  const join = (ssid: string) => {
    const network = WIFI_NETWORKS.find(n => n.ssid === ssid);
    if (!network || network.connected) return;
    if (network.secured) {
      setHint(WIFI_WRONG_PASSWORD);
      return;
    }
    if (network.hire) {
      useTerminalStore.getState().setPendingCommand('hire devanshu');
      openWindow('terminal');
      setOpen(false);
    }
  };

  return (
    <div ref={ref} className="relative">
      <TrayButton label="Wi-Fi" onClick={toggle} expanded={open} buttonRef={buttonRef}>
        <Wifi size={13} strokeWidth={2} />
      </TrayButton>
      <Panel open={open} label="Wi-Fi networks">
        <Heading>Wi-Fi</Heading>
        <ul>
          {WIFI_NETWORKS.map(n => (
            <li key={n.ssid}>
              <button
                type="button"
                onClick={() => join(n.ssid)}
                disabled={n.connected}
                className="w-full flex items-center gap-2.5 px-1.5 py-1.5 text-left rounded-md
                           hover:bg-text/[0.08] disabled:cursor-default disabled:hover:bg-transparent
                           touch:min-h-11"
              >
                <Wifi size={12} strokeWidth={2} className={n.connected ? '' : 'opacity-50'} />
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-medium">{n.ssid}</span>
                  {n.connected && (
                    <span className="block text-caption tabular-nums text-text-secondary">{formatPing(ping)}</span>
                  )}
                </span>
                {n.connected && <Check size={12} strokeWidth={2.2} aria-label="Connected" />}
                {n.secured && <Lock size={11} strokeWidth={2} className="opacity-50" aria-label="Secured" />}
              </button>
            </li>
          ))}
        </ul>
        {hint && (
          <>
            <Hairline />
            <p role="status" className="px-1.5 py-1 text-text-secondary">{hint}</p>
          </>
        )}
      </Panel>
    </div>
  );
}

export function BatteryTray() {
  const { open, setOpen, toggle, ref, buttonRef } = useTray('battery');
  const [visitor, setVisitor] = useState<VisitorBattery | null>(null);
  const openWindow = useOSStore(s => s.openWindow);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    readVisitorBattery().then(b => { if (!cancelled) setVisitor(b); });
    return () => { cancelled = true; };
  }, [open]);

  const theirs = visitorBatteryLine(visitor);
  const rows: Array<[string, string]> = [
    ['Power source', BATTERY_MINE.source],
    ['Time remaining', BATTERY_MINE.remaining],
  ];

  return (
    <div ref={ref} className="relative">
      <TrayButton label="Battery" onClick={toggle} expanded={open} buttonRef={buttonRef}>
        <BatteryMedium size={14} strokeWidth={1.8} />
      </TrayButton>
      <Panel open={open} label="Battery">
        <div className="flex items-baseline justify-between px-1.5 pb-1">
          <Heading className="px-0">Battery</Heading>
          <span className="font-medium tabular-nums">{BATTERY_MINE.level}</span>
        </div>
        <dl className="px-1.5">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 py-0.5">
              <dt className="text-text-secondary">{k}</dt>
              <dd className="font-medium text-right">{v}</dd>
            </div>
          ))}
        </dl>
        {theirs && (
          <>
            <Hairline />
            <p role="status" className="px-1.5 py-0.5 text-text-secondary">{theirs}</p>
            {isLowBattery(visitor) && (
              <button
                type="button"
                onClick={() => { openWindow('resume'); setOpen(false); }}
                className="mx-1.5 mt-1.5 mb-0.5 text-accent underline underline-offset-4 hover:no-underline
                           touch:min-h-11"
              >
                Open the resume
              </button>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}
