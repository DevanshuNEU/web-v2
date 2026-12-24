import { describe, it, expect } from 'vitest';
import { spring, INSTANT, withReduced, ease, dur, tween, dragSettle, reveal } from '@/lib/motion';

describe('motion tokens', () => {
  it('has one curve: fast out, long settle, no overshoot', () => {
    expect(ease.out).toEqual([0.25, 1, 0.5, 1]);
    // y2 at 1 means the curve never passes its end value.
    expect(ease.out[3]).toBeLessThanOrEqual(1);
  });

  it('has three durations: 150, 280 and 420 ms', () => {
    expect(dur).toEqual({ fast: 0.15, base: 0.28, slow: 0.42 });
  });

  it('builds each tween from the curve and a duration', () => {
    for (const key of ['fast', 'base', 'slow'] as const) {
      expect(tween[key]).toEqual({ type: 'tween', duration: dur[key], ease: ease.out });
    }
  });

  it('keeps the spring presets older importers use', () => {
    for (const key of ['window', 'windowLayout', 'dock', 'genie', 'magnetic', 'parallax', 'bubble'] as const) {
      expect(spring[key]).toBeTypeOf('object');
    }
  });

  it('damps every spring critically or more, so nothing overshoots', () => {
    for (const [key, s] of Object.entries(spring)) {
      const mass = 'mass' in s ? s.mass : 1;
      const critical = 2 * Math.sqrt(s.stiffness * mass);
      expect(s.damping, key).toBeGreaterThanOrEqual(critical);
    }
    expect(dragSettle.bounceDamping).toBeGreaterThanOrEqual(2 * Math.sqrt(dragSettle.bounceStiffness));
  });

  it('reveals items on the base tween, not a spring', () => {
    const show = reveal.item(false).show as { transition: unknown };
    expect(show.transition).toBe(tween.base);
  });

  it('INSTANT collapses motion to zero duration', () => {
    expect(INSTANT).toEqual({ duration: 0 });
  });

  describe('withReduced', () => {
    const base = tween.base;

    it('returns the base transition when motion is allowed', () => {
      expect(withReduced(base, false)).toBe(base);
    });

    it('returns INSTANT when reduced motion is requested', () => {
      expect(withReduced(base, true)).toBe(INSTANT);
    });

    it('treats a null preference (pre-hydration) as not-reduced', () => {
      expect(withReduced(base, null)).toBe(base);
    });
  });
});
