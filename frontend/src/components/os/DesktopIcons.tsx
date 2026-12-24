'use client';

/**
 * DesktopIcons: macOS-style shortcut icons on the desktop surface.
 *
 * Four curated shortcuts, recruiter first: About Me, Projects, Resume, Contact.
 * Help stays in the dock's Launchpad.
 *
 * Quiet by design: the shared app tile, a 0.96 press scale, and a label set
 * straight on the wallpaper in the wallpaper ink with a soft text shadow.
 */

import { motion, useReducedMotion } from 'framer-motion';
import { useLaunchpadStore } from '@/store/launchpadStore';
import { reveal, PARALLAX_DEPTH } from '@/lib/motion';
import { useParallaxDepth } from '@/hooks/useParallaxDepth';
import { appRegistry, getAppLabel } from '@/lib/appRegistry';
import { openAppWindow } from '@/lib/windowFocus';
import AppIcon from './AppIcon';
import type { AppType } from '../../../../shared/types';

// ---------------------------------------------------------------------------
// Curated desktop app list
// ---------------------------------------------------------------------------

const DESKTOP_APP_TYPES: AppType[] = ['about-me', 'projects', 'writing', 'resume', 'contact'];

// ---------------------------------------------------------------------------
// Single icon
// ---------------------------------------------------------------------------

interface DesktopIconProps {
  appType: AppType;
  label: string;
}

function DesktopIcon({ appType, label }: DesktopIconProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      // Entrance is orchestrated by the grid container via the shared reveal
      // variants; collapses to instant when reduced.
      variants={reveal.item(reduced)}
      className="w-[80px]"
    >
      {/* One button holds the icon and its label: the visible label is the
          accessible name, and clicking the label opens the app too. */}
      <button
        type="button"
        onClick={() => openAppWindow(appType)}
        className="group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-lg"
      >
        {/* The press scale is CSS: framer's whileTap makes its element a Tab
            stop, which gave every icon two. */}
        <span className="block transition-transform duration-150 ease-out group-active:scale-[0.96] motion-reduce:transform-none">
          <AppIcon appType={appType} size={56} />
        </span>

        <span className="max-w-[80px] truncate text-center text-ui font-medium text-on-wall [text-shadow:var(--on-wall-shadow)]">
          {label}
        </span>
      </button>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------

export default function DesktopIcons() {
  const reduced = useReducedMotion();
  // Launchpad is modal: hide the shortcuts behind it from Tab and clicks.
  const launchpadOpen = useLaunchpadStore(s => s.isOpen);
  // Mid-depth parallax drift from the shared provider; rests at 0 under
  // reduced motion / coarse pointer.
  const { x, y } = useParallaxDepth(PARALLAX_DEPTH.mid);

  return (
    <motion.div
      style={{ x, y }}
      variants={reveal.container(reduced)}
      initial="hidden"
      animate="show"
      // 16px lower on touch, where the menu bar is 16px taller (44px, not 28).
      className={`absolute top-12 left-5 flex flex-col gap-5 z-[1] touch:top-16 ${launchpadOpen ? 'invisible' : ''}`}
    >
      {DESKTOP_APP_TYPES.map((appType) => {
        const reg = appRegistry[appType];
        if (!reg) return null;
        const label = getAppLabel(appType);
        return (
          <DesktopIcon
            key={appType}
            appType={appType}
            label={label.title}
          />
        );
      })}
    </motion.div>
  );
}
