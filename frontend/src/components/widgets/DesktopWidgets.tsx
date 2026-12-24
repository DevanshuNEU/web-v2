'use client';

/**
 * DesktopWidgets: the owner card, top-right of the desktop.
 *
 * Says whose desktop this is and gives the two things a recruiter came for,
 * the resume and a way to get in touch. Every line comes from the data files
 * (data/aboutMe.ts, data/projectMeta.ts, data/portfolio.json): nothing here
 * is written twice.
 *
 * Positioning: top-right, its top edge level with the first desktop icon
 * (48px, or 64px on touch under the taller menu bar). It lives under windows (macOS layering) and fades out while a
 * window overlaps it, so it never shows as a half-clipped sliver beside a
 * window. It also hides while the About window is open, since that window
 * says the same things at full size.
 */

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useOSStore } from '@/store/osStore';
import { useLaunchpadStore } from '@/store/launchpadStore';
import { useIsMono } from '@/hooks/usePalette';
import { identity, mastheadSpecLine, contactLinks } from '@/data/aboutMe';
import { projectMeta } from '@/data/projectMeta';
import { DOCK_H } from '@/lib/windowSnap';
import { menuBarHeight } from '@/lib/windowGeometry';

const NOW_BUILDING = Object.values(projectMeta).find(p => p.displayName === 'OpenCodeIntel');

/** Glass card: the one material shared with the dock (24px blur, 150% saturation). */
const CARD_STYLE: CSSProperties = {
  background: 'rgb(var(--glass) / 0.82)',
  backdropFilter: 'blur(var(--glass-blur)) saturate(150%)',
  WebkitBackdropFilter: 'blur(var(--glass-blur)) saturate(150%)',
  boxShadow: '0 0 0 0.5px var(--edge), inset 0 0.5px 0 var(--lit), 0 16px 40px -12px rgb(var(--shade) / 0.45)',
};

type Box = { left: number; top: number; right: number; bottom: number };

export function DesktopWidgets() {
  const windows = useOSStore(s => s.windows);
  const openWindow = useOSStore(s => s.openWindow);
  const launchpadOpen = useLaunchpadStore(s => s.isOpen);
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    const measure = () => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setBox({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const mono = useIsMono();
  const aboutOpen = windows.some(w => w.appType === 'about-me' && w.isOpen && !w.isMinimized);

  const overlapped = !!box && windows.some(w => {
    if (!w.isOpen || w.isMinimized) return false;
    const top = menuBarHeight();
    const b = w.isMaximized
      ? { x: 0, y: top, width: window.innerWidth, height: window.innerHeight - top - DOCK_H }
      : { ...w.position, ...w.size };
    return b.x < box.right && b.x + b.width > box.left && b.y < box.bottom && b.y + b.height > box.top;
  });
  const covered = aboutOpen || overlapped;

  // Three equal buttons in one row; the first (the resume) is the one filled
  // control, in the accent fill with its own ink (never white on amber).
  // They grow to 44px on touch so each is a full finger target.
  const btnBase =
    'inline-flex min-h-8 touch:min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-[8px] border px-2 ' +
    'text-ui font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 ' +
    'focus-visible:outline-offset-2 focus-visible:outline-text';
  const filled = `${btnBase} border-transparent bg-accent-fill text-on-accent hover:brightness-95`;
  const outlined = `${btnBase} border-border text-text hover:bg-text/[0.08]`;

  return (
    <aside
      ref={ref}
      aria-label={`About ${identity.name}`}
      aria-hidden={covered || undefined}
      className={`absolute right-5 top-12 touch:top-16 z-[1] w-[296px] select-none transition-opacity duration-200 ${
        covered ? 'pointer-events-none opacity-0' : 'opacity-100'
      } ${launchpadOpen ? 'invisible' : ''}`}
    >
      <div className="rounded-[18px] p-5" style={CARD_STYLE}>
        <p className="font-display text-title text-text">{identity.name}</p>
        <p className="mt-1 text-ui text-text-secondary">{mastheadSpecLine.join(', ')}</p>

        <p className="mt-3 flex items-center gap-2 text-ui text-text">
          <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${mono ? 'bg-text' : 'bg-success'}`} />
          {identity.availabilityShort}
        </p>

        {NOW_BUILDING && (
          <p className="mt-2 text-ui text-text-secondary">
            <span className="text-text">Now building {NOW_BUILDING.displayName}:</span>{' '}
            {NOW_BUILDING.tagline.charAt(0).toLowerCase() + NOW_BUILDING.tagline.slice(1)}.
          </p>
        )}

        <div className="mt-4 flex gap-2">
          <button type="button" tabIndex={covered ? -1 : 0} onClick={() => openWindow('resume')} className={filled}>
            Resume
          </button>
          <button type="button" tabIndex={covered ? -1 : 0} onClick={() => openWindow('contact')} className={outlined}>
            Contact
          </button>
          <a href={`mailto:${contactLinks.email}`} tabIndex={covered ? -1 : 0} className={outlined}>
            Email
          </a>
        </div>
      </div>
    </aside>
  );
}
