'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTheme, type Wallpaper } from '@/store/themeStore';
import { isZakimWallpaper, wallpaperBase, zakimPhaseUrl } from '@/data/wallpapers';
import { useIsMono } from '@/hooks/usePalette';
import { PARALLAX_DEPTH, ease } from '@/lib/motion';
import { useParallaxDepth } from '@/hooks/useParallaxDepth';
import { useParallaxEnabled } from '@/components/os/ParallaxProvider';
import { bostonPhase, msUntilNextBostonPhase, type DayPhase } from '@/lib/livingDesktop';

// The wallpaper drifts with the pointer: the drift comes from the shared
// ParallaxProvider via useParallaxDepth(PARALLAX_DEPTH.wallpaper). When the
// provider source rests at 0 (reduced / coarse pointer) the drift is 0.

// ---------------------------------------------------------------------------
// Static wallpaper (the three signature pictures)
// ---------------------------------------------------------------------------

/** A portrait screen gets the phone crop when the wallpaper has one. */
const PORTRAIT = '(max-aspect-ratio: 3/4)';
/**
 * How far a still wallpaper is scaled past the screen while the pointer can
 * move it: enough to hide the edges under the deepest drift (PARALLAX_BASE,
 * 10 px each way) down to a 667 px tall window.
 */
export const WALLPAPER_OVERSCAN = 1.03;
/** The cross-fade between two of Zakim's sky phases, in seconds. */
const SKY_FADE_S = 1.2;

/**
 * Boston's sky phase, for Zakim only (null otherwise, or when the time zone
 * cannot be read). One timeout to the next phase boundary, never a polling
 * interval. Nothing is scheduled while the tab is hidden; coming back re-reads
 * the clock, which also covers a laptop waking from sleep.
 */
function useBostonSky(enabled: boolean): DayPhase | null {
  const [phase, setPhase] = useState<DayPhase | null>(() => (enabled ? bostonPhase() : null));
  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      setPhase(bostonPhase());
      // A second past the boundary, so the clock has surely turned over.
      timer = window.setTimeout(check, msUntilNextBostonPhase() + 1000);
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [enabled]);
  return phase;
}

/** Fetch and decode an image off screen, so it can appear without a blank frame. */
function fetchAndDecode(url: string): Promise<void> {
  const img = new Image();
  img.src = url;
  if (typeof img.decode === 'function') return img.decode();
  return new Promise((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
  });
}

/** One picture of the wallpaper; `fadeIn` makes it cross-fade in over the one below. */
function WallpaperLayer({
  src,
  phoneSrc,
  fadeIn,
  onShown,
  onError,
}: {
  src: string;
  phoneSrc?: string;
  fadeIn: boolean;
  onShown?: () => void;
  onError?: () => void;
}) {
  return (
    <motion.div
      className="absolute inset-0"
      initial={fadeIn ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: SKY_FADE_S, ease: ease.out }}
      onAnimationComplete={onShown}
    >
      <picture>
        {phoneSrc && <source media={PORTRAIT} srcSet={phoneSrc} />}
        <img
          src={src}
          alt=""
          decoding="async"
          fetchPriority="high"
          draggable={false}
          onError={onError}
          className="absolute inset-0 h-full w-full select-none object-cover object-center"
        />
      </picture>
    </motion.div>
  );
}

/**
 * A baked wallpaper, covering the screen from its center. It is the largest
 * thing on the first screen, so it loads eagerly at high priority. A portrait
 * screen (a tablet held upright) gets the phone crop when there is one, so the
 * bridge is not cut down to a sliver. The flat tones of the picture sit under
 * it while it decodes, so the first frame is never the bare window color.
 * Served as is (no next/image): the WebP is already small, and re-encoding it
 * bands the gradients.
 *
 * Live, cheaply:
 * - Zakim's desktop picture follows Boston's sky (dawn, day, dusk, night),
 *   one baked file per phase, the same one lib/themeBoot.ts preloads. On a
 *   phase change the next file is fetched and decoded first, then cross-faded
 *   in (swapped at once under reduced motion). If a phase file fails, the
 *   phase-less baked file takes its place.
 * - With a fine pointer and motion allowed, the picture drifts with the shared
 *   parallax springs, a few px like a small turn of the camera. It is a
 *   transform on its own compositor layer: no React render, layout or paint
 *   per pointer move. Otherwise there is no transform at all.
 */
function StaticWallpaper({ wallpaper, mono, reduced }: { wallpaper: Wallpaper; mono: boolean; reduced: boolean }) {
  const fallback = wallpaper.imageUrl;
  const phase = useBostonSky(isZakimWallpaper(wallpaper));
  const [failed, setFailed] = useState(false);
  const target = failed ? fallback : zakimPhaseUrl(fallback, phase) ?? fallback;
  const [shown, setShown] = useState(target);
  const [incoming, setIncoming] = useState<string | null>(null);

  const drifts = useParallaxEnabled() && !reduced;
  const parallax = useParallaxDepth(PARALLAX_DEPTH.wallpaper);

  useEffect(() => {
    if (target === shown || target === incoming) return;
    // A portrait screen paints the phone crop, which has no phases.
    if (window.matchMedia?.(PORTRAIT).matches) {
      setShown(target);
      return;
    }
    let cancelled = false;
    fetchAndDecode(target).then(
      () => {
        if (cancelled) return;
        if (reduced) setShown(target);
        else setIncoming(target);
      },
      () => {
        // The next file did not load: keep the picture that is on screen.
      }
    );
    return () => {
      cancelled = true;
    };
  }, [target, shown, incoming, reduced]);

  const onLayerError = (url: string) => {
    if (url === fallback) return;
    setFailed(true);
    setIncoming(null);
    setShown(fallback);
  };

  // Keyed by URL, so the layer that faded in is the same element afterwards:
  // finishing the fade only drops the old layer, it never swaps an src.
  const layers = [shown, incoming].map((url) =>
    url ? (
      <WallpaperLayer
        key={url}
        src={url}
        phoneSrc={wallpaper.phoneImageUrl}
        fadeIn={url === incoming}
        onShown={
          url === incoming
            ? () => {
                setShown(url);
                setIncoming(null);
              }
            : undefined
        }
        onError={() => onLayerError(url)}
      />
    ) : null
  );

  return (
    <div
      aria-hidden
      data-wallpaper={wallpaper.id}
      className="fixed inset-0 w-full h-full -z-10 overflow-hidden bg-bg"
      style={{ background: wallpaperBase(wallpaper, 'desktop', phase), filter: mono ? 'grayscale(1)' : undefined }}
    >
      {drifts ? (
        <motion.div
          data-wallpaper-layer
          className="absolute inset-0"
          style={{ x: parallax.x, y: parallax.y, scale: WALLPAPER_OVERSCAN, willChange: 'transform' }}
        >
          {layers}
        </motion.div>
      ) : (
        <div data-wallpaper-layer className="absolute inset-0">
          {layers}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function AnimatedBackground() {
  const { wallpaper } = useTheme();
  // Mono palette renders the wallpaper in grayscale at render time.
  const mono = useIsMono();
  const reduced = !!useReducedMotion();

  if (!wallpaper) return <div className="fixed inset-0 -z-10 bg-bg" />;

  return <StaticWallpaper key={wallpaper.id} wallpaper={wallpaper} mono={mono} reduced={reduced} />;
}
