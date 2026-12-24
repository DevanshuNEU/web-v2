import { describe, it, expect } from 'vitest';
import { bostonHour, bostonPhase, msUntilNextBostonPhase } from '@/lib/livingDesktop';
import { zakimPhaseUrl, wallpaperBase, ZAKIM_PHASE_BASE, WALLPAPER_BASE, isZakimWallpaper } from '@/data/wallpapers';
import { ZAKIM_WALLPAPERS } from '@/store/themeStore';

const at = (iso: string) => new Date(iso);
const H = 60 * 60 * 1000;

describe('bostonHour', () => {
  it('reads the hour in Boston, not the machine, in winter (EST, UTC-5)', () => {
    expect(bostonHour(at('2026-12-23T12:59:00Z'))).toBe(7);
    expect(bostonHour(at('2026-12-23T13:00:00Z'))).toBe(8);
    expect(bostonHour(at('2026-12-24T04:30:00Z'))).toBe(23);
    expect(bostonHour(at('2026-12-24T05:00:00Z'))).toBe(0);
  });

  it('follows daylight saving time in summer (EDT, UTC-4)', () => {
    expect(bostonHour(at('2026-07-01T12:00:00Z'))).toBe(8);
    expect(bostonHour(at('2026-07-01T04:00:00Z'))).toBe(0);
  });

  it('skips 2 AM on the spring-forward night and repeats 1 AM in the fall', () => {
    // 2026-03-08: 06:59Z is 1:59 EST, 07:00Z is 3:00 EDT.
    expect(bostonHour(at('2026-03-08T06:59:00Z'))).toBe(1);
    expect(bostonHour(at('2026-03-08T07:00:00Z'))).toBe(3);
    // 2026-11-01: 05:30Z is 1:30 EDT, 06:30Z is 1:30 EST.
    expect(bostonHour(at('2026-11-01T05:30:00Z'))).toBe(1);
    expect(bostonHour(at('2026-11-01T06:30:00Z'))).toBe(1);
  });
});

describe('bostonPhase', () => {
  it('turns at 5, 8, 17 and 20 Boston time', () => {
    // December, EST: Boston hour = UTC hour - 5.
    expect(bostonPhase(at('2026-12-23T09:59:59Z'))).toBe('night'); // 4:59
    expect(bostonPhase(at('2026-12-23T10:00:00Z'))).toBe('dawn'); // 5:00
    expect(bostonPhase(at('2026-12-23T12:59:59Z'))).toBe('dawn'); // 7:59
    expect(bostonPhase(at('2026-12-23T13:00:00Z'))).toBe('day'); // 8:00
    expect(bostonPhase(at('2026-12-23T21:59:59Z'))).toBe('day'); // 16:59
    expect(bostonPhase(at('2026-12-23T22:00:00Z'))).toBe('dusk'); // 17:00
    expect(bostonPhase(at('2026-12-24T00:59:59Z'))).toBe('dusk'); // 19:59
    expect(bostonPhase(at('2026-12-24T01:00:00Z'))).toBe('night'); // 20:00
  });

  it('uses the summer offset in July', () => {
    expect(bostonPhase(at('2026-07-01T08:59:00Z'))).toBe('night'); // 4:59 EDT
    expect(bostonPhase(at('2026-07-01T09:00:00Z'))).toBe('dawn'); // 5:00 EDT
  });
});

describe('msUntilNextBostonPhase', () => {
  it('counts to the next boundary within a phase', () => {
    // 7:30 EST, dawn ends at 8:00.
    expect(msUntilNextBostonPhase(at('2026-12-23T12:30:00Z'))).toBe(30 * 60 * 1000);
    // 20:00 EST, night lasts until 5:00.
    expect(msUntilNextBostonPhase(at('2026-12-24T01:00:00Z'))).toBe(9 * H);
  });

  it('is an hour shorter across the spring-forward night', () => {
    // Sat 2026-03-07 20:00 EST to Sun 5:00 EDT (09:00Z) is 8 hours, not 9.
    expect(msUntilNextBostonPhase(at('2026-03-08T01:00:00Z'))).toBe(8 * H);
  });

  it('is an hour longer across the fall-back night', () => {
    // Sat 2026-10-31 20:00 EDT to Sun 5:00 EST (10:00Z) is 10 hours.
    expect(msUntilNextBostonPhase(at('2026-11-01T00:00:00Z'))).toBe(10 * H);
  });

  it('always lands on a moment with a different phase', () => {
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 7 * H + 13 * 60 * 1000) {
      const now = new Date(t);
      const next = new Date(t + msUntilNextBostonPhase(now));
      expect(bostonPhase(next)).not.toBe(bostonPhase(now));
      expect(bostonPhase(new Date(next.getTime() - 1))).toBe(bostonPhase(now));
    }
  });
});

describe('zakimPhaseUrl', () => {
  it('picks the phase file for a Zakim desktop picture', () => {
    expect(zakimPhaseUrl('/wallpapers/zakim-dark-desktop.webp', 'night')).toBe('/wallpapers/zakim-dark-desktop-night.webp');
    expect(zakimPhaseUrl('/wallpapers/zakim-light-desktop.webp', 'day')).toBe('/wallpapers/zakim-light-desktop-day.webp');
  });

  it('leaves the phone crop, other wallpapers and an unknown phase alone', () => {
    expect(zakimPhaseUrl('/wallpapers/zakim-dark-phone.webp', 'day')).toBe('/wallpapers/zakim-dark-phone.webp');
    expect(zakimPhaseUrl('/wallpapers/disc-dark-desktop.webp', 'day')).toBe('/wallpapers/disc-dark-desktop.webp');
    expect(zakimPhaseUrl('/wallpapers/zakim-dark-desktop.webp', null)).toBe('/wallpapers/zakim-dark-desktop.webp');
    expect(zakimPhaseUrl(undefined, 'day')).toBeUndefined();
  });
});

describe('wallpaperBase with a phase', () => {
  it('paints the tones of the phase file under Zakim on the desktop', () => {
    expect(wallpaperBase(ZAKIM_WALLPAPERS.dark, 'desktop', 'night')).toBe(ZAKIM_PHASE_BASE.dark.night);
    expect(wallpaperBase(ZAKIM_WALLPAPERS.light, 'desktop', 'day')).toBe(ZAKIM_PHASE_BASE.light.day);
  });

  it('keeps the original tones for the original looks, the phone and no phase', () => {
    expect(ZAKIM_PHASE_BASE.dark.dusk).toBe(WALLPAPER_BASE['zakim-dark'].desktop);
    expect(ZAKIM_PHASE_BASE.light.dawn).toBe(WALLPAPER_BASE['zakim-light'].desktop);
    expect(wallpaperBase(ZAKIM_WALLPAPERS.dark, 'phone', 'night')).toBe(WALLPAPER_BASE['zakim-dark'].phone);
    expect(wallpaperBase(ZAKIM_WALLPAPERS.dark, 'desktop')).toBe(WALLPAPER_BASE['zakim-dark'].desktop);
  });

  it('only Zakim has a sky clock', () => {
    expect(isZakimWallpaper(ZAKIM_WALLPAPERS.dark)).toBe(true);
    expect(isZakimWallpaper({ id: 'disc-dark' })).toBe(false);
  });
});
