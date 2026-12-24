'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useTheme } from '@/store/themeStore';
import { useSpotlightStore } from '@/store/spotlightStore';
import { identity } from '@/data/aboutMe';
import { Z } from '@/lib/zLayers';
import { tween } from '@/lib/motion';
import { useOSStore } from '@/store/osStore';
import { useAnalyticsStore } from '@/store/analyticsStore';
import { useDeepLinkStore } from '@/store/deepLinkStore';
import { twinPathFor } from '@/lib/deepLink';
import { getAppLabel } from '@/lib/appRegistry';
import { isSoundEnabled, setSoundEnabled } from '@/hooks/useSoundEffects';
import { Sun, Moon, Volume2, VolumeX, Search } from 'lucide-react';
import { WifiTray, BatteryTray } from './TrayMenus';

export default function MenuBar() {
  const { mode, toggleMode } = useTheme();
  const trackEvent = useAnalyticsStore(s => s.trackEvent);
  // The focused, visible window's app type, as a string: moves and resizes
  // leave it unchanged, so they do not re-render the menu bar.
  const activeAppType = useOSStore(s => {
    const active = s.windows.find(w => w.id === s.activeWindowId && w.isOpen && !w.isMinimized);
    return active ? active.appType : null;
  });

  // The item the focused app shows, so "Plain version" lands on the same
  // post or project. A string too, for the same reason.
  const activeItem = useDeepLinkStore(s => (activeAppType ? s.items[activeAppType] ?? null : null));
  const plainHref =
    (activeAppType && twinPathFor({ app: activeAppType, item: activeItem ?? undefined })) || '/about';

  const [time, setTime] = useState<Date | null>(null);
  useEffect(() => {
    setTime(new Date());
    const t = setInterval(() => setTime(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);

  const [soundOn, setSoundOn] = useState(false);
  useEffect(() => { setSoundOn(isSoundEnabled()); }, []);

  const handleSoundToggle = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
  };

  const openSpotlight = useSpotlightStore(s => s.open);
  const reduced = useReducedMotion();
  const [isMac, setIsMac] = useState(true);
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
  }, []);

  const activeAppLabel = activeAppType ? getAppLabel(activeAppType).windowTitle : null;

  const handleThemeToggle = () => {
    const next = mode === 'dark' ? 'light' : 'dark';
    toggleMode();
    trackEvent('theme_change', `Switched to ${next} mode`, { theme: next });
  };

  const formattedTime = time
    ? time.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';

  const isDark = mode === 'dark';

  // One ink for everything on the bar: it sits straight on the wallpaper,
  // over a short shade fade in dark mode (globals.css, SLICE D). On touch the
  // bar is 44px and every control fills its height, so each one is a full
  // finger target; windowGeometry.menuBarHeight() keeps windows below it.
  return (
    <div
      role="banner"
      aria-label="System menu bar"
      className="menu-bar fixed top-0 inset-x-0 h-7 touch:h-11 flex items-center justify-between gap-4 px-4 select-none text-ui text-on-wall"
      style={{ zIndex: Z.menuBar }}
    >
      {/* Left: the owner's name, always, then the focused app like macOS */}
      <div className="flex min-w-0 items-center gap-3 overflow-hidden">
        <span className="whitespace-nowrap font-semibold">
          {identity.name}
        </span>
        <AnimatePresence mode="wait" initial={false}>
          {activeAppLabel && (
            <motion.span
              key={activeAppLabel}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={tween.fast}
              className="truncate"
            >
              {activeAppLabel}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Right: system tray */}
      <div className="flex items-center gap-1">
        {/* The plain HTML page for the focused window, or About. A real link,
            so middle click opens a new tab. */}
        <a
          href={plainHref}
          title={plainHref}
          className="flex h-6 items-center whitespace-nowrap rounded-md px-2
                     hover:bg-on-wall/10 transition-colors duration-150
                     touch:h-11 touch:px-3"
        >
          Plain version
        </a>

        {/* Visible way into Spotlight: most visitors never guess Cmd+K */}
        <button
          type="button"
          onClick={openSpotlight}
          aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
          aria-haspopup="dialog"
          className="flex h-6 items-center gap-1.5 rounded-md px-2
                     hover:bg-on-wall/10 transition-colors duration-150 cursor-pointer
                     touch:h-11 touch:px-3"
        >
          <Search size={14} strokeWidth={2} aria-hidden />
          <span>Search</span>
        </button>

        {/* Wi-Fi and battery: tray menus with easter eggs (TrayMenus.tsx) */}
        <WifiTray />
        <BatteryTray />

        {/* Volume / mute toggle: muted is a state, not a disabled control,
            so both icons keep the full ink. */}
        <button
          onClick={handleSoundToggle}
          className="flex items-center justify-center w-7 h-6 rounded-md cursor-pointer
                     hover:bg-on-wall/10 transition-colors duration-150 touch:h-11 touch:w-11 touch:shrink-0"
          title={soundOn ? 'Mute sounds' : 'Unmute sounds'}
          aria-label={soundOn ? 'Mute sounds' : 'Unmute sounds'}
          aria-pressed={soundOn}
        >
          {soundOn
            ? <Volume2 size={14} strokeWidth={1.8} aria-hidden />
            : <VolumeX size={14} strokeWidth={1.8} aria-hidden />
          }
        </button>

        {/* Theme toggle */}
        <button
          onClick={handleThemeToggle}
          className="flex items-center justify-center w-7 h-6 rounded-md
                     hover:bg-on-wall/10 transition-colors duration-150 cursor-pointer
                     touch:h-11 touch:w-11 touch:shrink-0"
          title={isDark ? 'Light mode' : 'Dark mode'}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark
            ? <Sun size={14} strokeWidth={2} aria-hidden />
            : <Moon size={14} strokeWidth={2} aria-hidden />
          }
        </button>

        {/* Date + time */}
        <span className="ml-1 font-medium tabular-nums cursor-default">
          {formattedTime}
        </span>
      </div>
    </div>
  );
}
