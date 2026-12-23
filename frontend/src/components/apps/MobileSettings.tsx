'use client';

/**
 * MobileSettings - the iOS-style Settings app, mounted as the mobile variant
 * of SettingsApp. Grouped lists and push navigation; selected states and
 * switches take the one accent (its tokens, so mono and a visitor's own
 * accent follow). In Mono the icon tiles are graphite too.
 *
 * Wires real controls (theme: System, Light or Dark; palette, accent,
 * wallpaper, sound effects, usage analytics) to themeStore and the sound and
 * analytics stores, so a setting here does what the desktop Preferences
 * document does.
 *
 * View tree (every row does something real; the fake Airplane Mode, Wi-Fi,
 * Bluetooth, Notifications and placeholder screens were removed):
 *   Root
 *   ├── About            (Profile row at top -> version and stack)
 *   ├── Sounds & haptics (sound effects toggle)
 *   ├── Display & Bright (System / Light / Dark, palette, accent picker)
 *   ├── Wallpaper        (three signature wallpapers, then More)
 *   └── Privacy          (usage analytics opt-out)
 *
 * Switches are MonoSwitch: the track fills with the accent when on (ink in
 * mono) and is a faint track when off.
 */

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Volume2,
  Sun,
  Image as ImageIcon,
  ShieldCheck,
  ChevronRight,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme, ACCENT_COLORS } from '@/store/themeStore';
import { useIsMono } from '@/hooks/usePalette';
import { useAnalyticsStore } from '@/store/analyticsStore';
import type { Wallpaper } from '@/store/themeStore';
import {
  groupWallpapersForTheme,
  isSignatureWallpaper,
  wallpaperSwatch,
} from '@/data/wallpapers';
import { hexToRgb, inkOn, triple } from '@/lib/accent';
import { CURRENT_VERSION } from '@/data/changelog';
import { ROLE_LINE } from '@/lib/site';
import {
  isSoundEnabled,
  setSoundEnabled,
  playSound,
} from '@/hooks/useSoundEffects';
import { spring, withReduced } from '@/lib/motion';
import MobilePushView, {
  useMobileNavigation,
  type PushViewEntry,
} from '@/components/mobile/ui/MobilePushView';
import MobileSection from '@/components/mobile/ui/MobileSection';
import MobileListRow from '@/components/mobile/ui/MobileListRow';
import MobileSegmented from '@/components/mobile/ui/MobileSegmented';
import IconTile from '@/components/mobile/ui/IconTile';

/* ────────────────────────────────────────────────────────────────────
 * Primitives - palette-gated chrome reused across the views.
 * ────────────────────────────────────────────────────────────────── */

/**
 * MonoSwitch - the switch used everywhere in mobile Settings.
 *
 * Accent-fill track when on (ink in mono), a faint track when off; the knob
 * springs across. role="switch" + aria-checked so the existing
 * tests (and screen readers) read it exactly like the iOS switch it replaces.
 */
function MonoSwitch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange?: (on: boolean) => void;
  label?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange?.(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200
                  ${on ? 'bg-accent-fill' : 'bg-text/15'}`}
    >
      <motion.span
        aria-hidden
        layout
        transition={withReduced(spring.bubble, reduced)}
        className="absolute top-1/2 h-[27px] w-[27px] -translate-y-1/2 rounded-full bg-surface shadow-[var(--shadow-sm)] ring-[0.5px] ring-border/40"
        style={{ left: on ? 'calc(100% - 29px)' : '2px' }}
      />
    </button>
  );
}

/** Convenience: a MonoSwitch wrapped as a MobileListRow custom accessory. */
function switchAccessory(
  on: boolean,
  onChange: (on: boolean) => void,
  label: string,
) {
  return <MonoSwitch on={on} onChange={onChange} label={label} />;
}

/**
 * MonoIconTile - the leading squircle. In Color it is the app tile (slate,
 * with the accent glyph), so Settings matches the home screen icons; in Mono
 * it is graphite on the window with a hairline.
 */
function MonoIconTile({ icon }: { icon: React.ReactNode }) {
  const mono = useIsMono();
  if (mono) {
    return (
      <span
        data-testid="icon-tile"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border border-border bg-surface text-text dark:bg-white/[0.06]"
      >
        {icon}
      </span>
    );
  }
  return (
    <IconTile
      color="linear-gradient(rgb(var(--tile-top)), rgb(var(--tile-bottom)))"
      iconColor="rgb(var(--tile-glyph-back))"
      icon={icon}
    />
  );
}

/* ────────────────────────────────────────────────────────────────────
 * Public entry
 * ────────────────────────────────────────────────────────────────── */

export default function MobileSettings() {
  return (
    <div data-testid="mobile-settings" className="h-full">
      <MobilePushView rootView={SETTINGS_ROOT} className="bg-bg" />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────
 * Root view
 * ────────────────────────────────────────────────────────────────── */

function SettingsRoot() {
  const nav = useMobileNavigation();

  return (
    <div className="py-4 flex flex-col gap-6 pb-12">
      <ProfileRow onOpen={() => nav.push(ABOUT_VIEW)} />

      <MobileSection inset>
        <MobileListRow
          icon={<MonoIconTile icon={<Sun size={16} strokeWidth={2.2} />} />}
          title="Display & brightness"
          onClick={() => nav.push(DISPLAY_VIEW)}
        />
        <MobileListRow
          icon={<MonoIconTile icon={<ImageIcon size={16} strokeWidth={2.2} />} />}
          title="Wallpaper"
          onClick={() => nav.push(WALLPAPER_VIEW)}
        />
        <MobileListRow
          icon={<MonoIconTile icon={<Volume2 size={16} strokeWidth={2.2} />} />}
          title="Sounds & haptics"
          onClick={() => nav.push(SOUNDS_VIEW)}
        />
      </MobileSection>

      <MobileSection inset>
        <MobileListRow
          icon={<MonoIconTile icon={<ShieldCheck size={16} strokeWidth={2.2} />} />}
          title="Privacy & security"
          onClick={() => nav.push(PRIVACY_VIEW)}
        />
      </MobileSection>
    </div>
  );
}

function ProfileRow({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="mx-3 flex items-center gap-4 rounded-xl bg-surface px-4 py-3 transition-opacity active:opacity-70"
    >
      <span
        className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full bg-accent-fill font-display text-title text-on-accent"
        aria-hidden
      >
        DC
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-lead font-semibold text-text">
          Devanshu Chicholikar
        </span>
        <span className="mt-0.5 block truncate text-ui text-text-secondary">
          {ROLE_LINE}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-text-secondary" />
    </button>
  );
}

/* ────────────────────────────────────────────────────────────────────
 * Real sub-views (have side effects)
 * ────────────────────────────────────────────────────────────────── */

function DisplayBrightnessView() {
  const {
    mode,
    followSystem,
    setMode,
    setFollowSystem,
    palette,
    setPalette,
    accentColor,
    setAccent,
  } = useTheme();
  const theme: 'system' | 'light' | 'dark' = followSystem ? 'system' : mode;

  return (
    <div className="py-4 flex flex-col gap-6">
      <MobileSection
        inset
        header="Appearance"
        footer={
          followSystem
            ? `Follows your phone's setting, ${mode} right now.`
            : `Stays ${mode}, whatever your phone says.`
        }
      >
        <div className="px-4 py-3">
          <MobileSegmented<'system' | 'light' | 'dark'>
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={theme}
            onChange={(next) => (next === 'system' ? setFollowSystem(true) : setMode(next))}
          />
        </div>
      </MobileSection>

      <MobileSection
        inset
        header="Palette"
        footer="Color is slate tiles with two-tone icons and an accent you pick. Mono is black and white."
      >
        <div className="px-4 py-3">
          <MobileSegmented<'mono' | 'color'>
            options={[
              { value: 'color', label: 'Color' },
              { value: 'mono', label: 'Mono' },
            ]}
            value={palette}
            onChange={(next) => setPalette(next)}
          />
        </div>
      </MobileSection>

      {/* Accent picker - inherently colorful, gated to the Color palette. */}
      {palette === 'color' && (
        <MobileSection
          inset
          header="Accent"
          footer={`${accentLabel(accentColor)}. Used for buttons, switches and highlights across devOS.`}
        >
          <div className="px-4 py-4 flex gap-3 flex-wrap" data-testid="accent-swatches">
            {Object.entries(ACCENT_COLORS).map(([name, color]) => {
              const isActive = accentColor === color;
              return (
                <button
                  key={name}
                  onClick={() => setAccent(color)}
                  aria-label={`Set accent ${name}`}
                  aria-pressed={isActive}
                  className="relative grid h-11 w-11 place-items-center rounded-full transition-transform active:scale-90"
                  style={{
                    background: color,
                    boxShadow: isActive
                      ? '0 0 0 3px rgb(var(--color-surface)), 0 0 0 5px rgb(var(--color-accent))'
                      : 'inset 0 0 0 0.5px rgb(0 0 0 / 0.2)',
                  }}
                >
                  {isActive && <Check size={18} strokeWidth={3} aria-hidden style={{ color: swatchInk(color) }} />}
                </button>
              );
            })}
          </div>
        </MobileSection>
      )}
    </div>
  );
}

function WallpaperView() {
  const { mode, wallpaper, setWallpaper } = useTheme();
  const mono = useIsMono();
  const { signature, more } = groupWallpapersForTheme(mode);
  // More starts open when the current wallpaper lives there.
  const [moreOpen, setMoreOpen] = useState(() => !!wallpaper && !isSignatureWallpaper(wallpaper));

  // The tile's check mark and the Current row confirm the pick; no toast.
  const choose = (wp: Wallpaper) => setWallpaper(wp);

  return (
    <div className="py-4 flex flex-col gap-6 pb-12">
      <MobileSection inset header="Current">
        <div className="px-4 py-3 flex items-center gap-3">
          <span
            className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-1 ring-border ${mono ? 'grayscale' : ''}`}
            style={{ background: wallpaperSwatch(wallpaper) }}
            aria-hidden
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-medium text-text">
              {wallpaper?.name ?? 'None'}
            </span>
            <span className="mt-0.5 block text-ui text-text-secondary">
              {wallpaper?.type === 'animated'
                ? 'Live on the desktop, a still here'
                : 'On the home and lock screens'}
            </span>
          </span>
        </div>
      </MobileSection>

      <MobileSection inset header="Wallpapers">
        <WallpaperGrid wps={signature} selectedId={wallpaper?.id} onSelect={choose} variant="signature" />
      </MobileSection>

      {more.length > 0 && (
        <MobileSection inset>
          <MobileListRow
            title="More wallpapers"
            onClick={() => setMoreOpen((open) => !open)}
            accessory={
              <ChevronRight
                aria-hidden
                size={18}
                strokeWidth={2.2}
                className={`text-text-secondary/60 transition-transform duration-150 ${moreOpen ? 'rotate-90' : ''}`}
              />
            }
          />
          {moreOpen && (
            <WallpaperGrid wps={more} selectedId={wallpaper?.id} onSelect={choose} variant="more" />
          )}
        </MobileSection>
      )}
    </div>
  );
}

function WallpaperGrid({
  wps,
  selectedId,
  onSelect,
  variant,
}: {
  wps: Wallpaper[];
  selectedId?: string;
  onSelect: (wp: Wallpaper) => void;
  /** Discriminator for tests (and screen readers). */
  variant: 'signature' | 'more';
}) {
  const mono = useIsMono();
  return (
    <div
      className="grid grid-cols-3 gap-3 px-3 py-3"
      data-testid={`wallpaper-grid-${variant}`}
    >
      {wps.map((wp) => {
        const selected = selectedId === wp.id;
        return (
          <button
            key={wp.id}
            onClick={() => onSelect(wp)}
            aria-label={`Use ${wp.name} wallpaper`}
            aria-pressed={selected}
            className="flex min-w-0 flex-col gap-1.5 text-left transition-transform active:scale-[0.97]"
          >
            <span
              className={`relative block aspect-[3/4] w-full overflow-hidden rounded-xl ${
                selected ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'ring-1 ring-border'
              } ${mono ? 'grayscale' : ''}`}
              style={{ background: wallpaperSwatch(wp) }}
            >
              {selected && (
                <span
                  aria-hidden
                  className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-accent-fill text-on-accent shadow-sm"
                >
                  <Check size={14} strokeWidth={3} />
                </span>
              )}
            </span>
            <span className={`truncate text-ui ${selected ? 'font-medium text-text' : 'text-text-secondary'}`}>
              {wp.name}
              {wp.type === 'animated' && ', live'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SoundsView() {
  const [soundOn, setSoundOn] = useState(false);
  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  const toggle = (next: boolean) => {
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) {
      setTimeout(() => playSound('notify'), 100);
      toast.success('Sound on.');
    } else {
      toast.success('Sound off.');
    }
  };

  return (
    <div className="py-4 flex flex-col gap-6">
      <MobileSection
        inset
        footer="When on, devOS plays a soft chime when apps open and close, and on notifications."
      >
        <MobileListRow
          title="Sound effects"
          accessory={switchAccessory(soundOn, toggle, 'Sound effects')}
        />
      </MobileSection>
    </div>
  );
}

function PrivacyView() {
  const isOptedOut = useAnalyticsStore((s) => s.isOptedOut);
  const setOptOut = useAnalyticsStore((s) => s.setOptOut);
  const analyticsOn = !isOptedOut;

  const toggle = (next: boolean) => {
    setOptOut(!next);
    toast.success(
      next
        ? 'Analytics on. Anonymous usage only.'
        : 'Analytics off. PostHog stops recording. Vercel still counts anonymous page views.',
    );
  };

  return (
    <div className="py-4 flex flex-col gap-6 pb-12">
      <MobileSection
        inset
        header="Usage analytics"
        footer="Anonymous, session-only. No accounts, no personal data, no cross-site tracking. Turn it off to stop PostHog. Vercel still counts anonymous page views."
      >
        <MobileListRow
          title="Usage analytics"
          accessory={switchAccessory(analyticsOn, toggle, 'Usage analytics')}
        />
      </MobileSection>
    </div>
  );
}

function AboutView() {
  return (
    <div className="py-4 flex flex-col gap-6 pb-12">
      <div className="px-5 pt-2">
        <h2 className="font-display text-title text-text">devOS {CURRENT_VERSION}</h2>
        <p className="mt-1 text-body text-text-secondary">
          Built by Devanshu Chicholikar.
        </p>
      </div>

      <MobileSection
        inset
        header="Stack"
        footer="An interactive portfolio built as a desktop OS, and as a phone."
      >
        <ul className="px-4 py-3 flex flex-wrap gap-x-4 gap-y-1.5" data-testid="stack-chips">
          {STACK.map((tech) => (
            <li key={tech} className="text-ui text-text">
              {tech}
            </li>
          ))}
        </ul>
      </MobileSection>
    </div>
  );
}

const STACK = [
  'Next.js 15',
  'React 19',
  'TypeScript',
  'Tailwind CSS',
  'Framer Motion',
  'Zustand',
  'PostHog',
];

/* ────────────────────────────────────────────────────────────────────
 * View registry - defined at the bottom so all view bodies above are in
 * scope (function declarations are hoisted, so JSX references are safe).
 * ────────────────────────────────────────────────────────────────── */

const SETTINGS_ROOT: PushViewEntry = {
  id: 'settings-root',
  title: 'Settings',
  element: <SettingsRoot />,
};

const SOUNDS_VIEW: PushViewEntry = {
  id: 'sounds',
  title: 'Sounds & haptics',
  element: <SoundsView />,
};

const DISPLAY_VIEW: PushViewEntry = {
  id: 'display',
  title: 'Display & brightness',
  element: <DisplayBrightnessView />,
};

const WALLPAPER_VIEW: PushViewEntry = {
  id: 'wallpaper',
  title: 'Wallpaper',
  element: <WallpaperView />,
};

const PRIVACY_VIEW: PushViewEntry = {
  id: 'privacy',
  title: 'Privacy & security',
  element: <PrivacyView />,
};

const ABOUT_VIEW: PushViewEntry = {
  id: 'about',
  title: 'About',
  element: <AboutView />,
};

/** The accent's preset name, sentence case, or "Custom". */
function accentLabel(color: string): string {
  const name = Object.entries(ACCENT_COLORS).find(([, c]) => c === color)?.[0];
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Custom';
}

/** Check-mark ink on an accent swatch: dark on light colors, white on dark. */
function swatchInk(hex: string): string {
  const rgb = hexToRgb(hex);
  return rgb ? `rgb(${triple(inkOn(rgb))})` : 'white';
}
