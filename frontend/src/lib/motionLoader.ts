import { pageSettled } from '@/hooks/useHydrated';

let ready = false;

/**
 * Loads the animation features for LazyMotion (components/mobile/PhoneShell.tsx)
 * once the page has settled, so they stay out of the first frame's downloads.
 */
export const loadMotionFeatures = () =>
  pageSettled()
    .then(() => import('@/lib/motionFeatures'))
    .then((mod) => {
      ready = true;
      return mod.default;
    });

/**
 * True once the features are in. A light `m` component cannot animate before
 * that, so anything that would start hidden or off screen (an app sliding up,
 * a fade in) must start in its final state until then, or it stays hidden.
 */
export const motionReady = () => ready;
