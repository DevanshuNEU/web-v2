'use client';

/**
 * LockScreen - iOS-style lock screen.
 *
 * Big time on top, date below, "tap or swipe up" hint at the bottom.
 * A tap anywhere or an upward swipe reveals the home screen.
 * Mirrors the dramatic feel of BootSequence - the user's first impression.
 */

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronUp, MapPin } from 'lucide-react';
import { useMobileStore } from '@/store/mobileStore';
import { useSwipe } from '@/hooks/useSwipe';
import { useHaptics } from '@/hooks/useHaptics';
import { useIsMono } from '@/hooks/usePalette';
import { identity } from '@/data/aboutMe';
import StatusBar from './StatusBar';
import PhoneWallpaper from './PhoneWallpaper';

export default function LockScreen() {
  const unlock = useMobileStore((s) => s.unlock);
  const haptics = useHaptics();
  const mono = useIsMono();
  const reduced = useReducedMotion();

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const handlers = useSwipe({
    onSwipe: (dir) => {
      if (dir === 'up') {
        haptics('medium');
        unlock();
      }
    },
    threshold: 60,
  });

  const time = formatTime(now);
  const date = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <motion.div
      // Opaque from its first frame: fading in showed the home screen through
      // it, for most of a second on a slow phone. Only leaving fades.
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03, transition: { duration: 0.25, ease: 'easeOut' } }}
      {...handlers}
      // A tap anywhere unlocks too: desktop-trained visitors and switch users
      // tap rather than swipe. The status-bar easter eggs stop propagation.
      onClick={() => {
        haptics('medium');
        unlock();
      }}
      // pan-x + pinch-zoom: blocks the vertical pan the swipe needs, keeps zoom.
      className="absolute inset-0 z-40 flex flex-col bg-bg text-on-wall on-wall-shadow touch-pan-x touch-pinch-zoom cursor-pointer"
    >
      {/* The same phone wallpaper as the home screen, so unlocking reads as
          the clock lifting off the picture rather than a change of scene. */}
      <PhoneWallpaper />

      <div className="relative pt-safe">
        <StatusBar />
      </div>

      {/* Time / date */}
      <div className="relative flex-1 flex flex-col items-center justify-start pt-10">
        <p className="text-lead font-medium">{date}</p>
        {/* The clock is the one size outside the scale: 82px, display face. */}
        <p className="font-display mt-1 text-[82px] leading-none tabular-nums">{time}</p>

        {/* Identity: the one useful thing a recruiter sees before unlocking */}
        <div className="mt-12 flex flex-col items-center gap-2">
          <p className="text-lead font-semibold">{identity.name}</p>
          <p className="text-body">{identity.title}</p>
          <div className="mt-1 flex items-center gap-5 text-ui">
            <span className="flex items-center gap-1.5">
              <MapPin size={14} strokeWidth={2} aria-hidden />
              {identity.location}
            </span>
            <span className="flex items-center gap-2">
              <motion.span
                aria-hidden
                className={`h-2 w-2 rounded-full ${mono ? 'bg-on-wall' : 'bg-success'}`}
                // One soft pulse when the screen appears, then it rests.
                initial={reduced ? false : { scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.42, delay: 0.3, ease: [0.25, 1, 0.5, 1] }}
              />
              {identity.availabilityShort}
            </span>
          </div>
        </div>
      </div>

      {/* Unlock hint. One inline padding: the old pb-safe + pb-10 pair
          conflicted (pb-safe won and computed to 0), so the hint sat flush
          against the bottom edge under the home indicator. The click bubbles
          to the root handler, so Enter / Space on it unlock as well. */}
      <div
        className="relative flex flex-col items-center gap-2"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 40px)' }}
      >
        <button
          type="button"
          className="touch-target flex flex-col items-center justify-center gap-2 px-4 py-2 active:opacity-60 transition-opacity"
        >
          {/* Nudges up twice to show the gesture, then rests. */}
          <motion.div
            animate={reduced ? undefined : { y: [0, -6, 0, -6, 0] }}
            transition={{ duration: 1.8, delay: 0.6, ease: 'easeInOut' }}
          >
            <ChevronUp size={26} strokeWidth={2} aria-hidden />
          </motion.div>
          <span className="text-ui">Tap or swipe up to open</span>
        </button>
      </div>
    </motion.div>
  );
}

function formatTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${m.toString().padStart(2, '0')}`;
}
