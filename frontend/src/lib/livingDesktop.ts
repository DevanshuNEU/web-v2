/**
 * Living-desktop ambient tint.
 *
 * Maps the local hour to a subtle color wash applied over the wallpaper: warm
 * at dawn/dusk, deep indigo at night, near-neutral midday. Pure function so the
 * boundaries are unit-testable.
 */

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export function phaseForHour(hour: number): DayPhase {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

const PHASE_TINT: Record<DayPhase, string> = {
  dawn: 'rgba(255, 170, 90, 0.14)', // amber
  day: 'rgba(120, 170, 255, 0.06)', // cool, faint
  dusk: 'rgba(255, 120, 80, 0.16)', // orange
  night: 'rgba(30, 40, 120, 0.20)', // deep indigo
};

export function tintForHour(hour: number): string {
  return PHASE_TINT[phaseForHour(hour)];
}

// ---------------------------------------------------------------------------
// Boston's sky clock: the Zakim wallpaper follows the hour where the bridge is,
// not where the visitor is. The same phases, read in America/New_York.
// ---------------------------------------------------------------------------

export const BOSTON_TIME_ZONE = 'America/New_York';

let bostonFormat: Intl.DateTimeFormat | null = null;

/**
 * The hour (0 to 23) in Boston at `date`, or null when the browser cannot read
 * the time zone (the caller then keeps the baked default picture). Uses the
 * same formatter options as the pre-paint script in lib/themeBoot.ts, so both
 * pick the same file. Some engines print midnight as "24"; % 24 folds it.
 */
export function bostonHour(date: Date = new Date()): number | null {
  try {
    bostonFormat ??= new Intl.DateTimeFormat('en-US', {
      timeZone: BOSTON_TIME_ZONE,
      hour: 'numeric',
      hourCycle: 'h23',
    });
    const hour = parseInt(bostonFormat.format(date), 10) % 24;
    return hour >= 0 ? hour : null;
  } catch {
    return null;
  }
}

/** The sky phase in Boston at `date`, or null when the hour cannot be read. */
export function bostonPhase(date: Date = new Date()): DayPhase | null {
  const hour = bostonHour(date);
  return hour === null ? null : phaseForHour(hour);
}

const HOUR_MS = 60 * 60 * 1000;

/**
 * Milliseconds from `date` until Boston's sky phase next changes. New York's
 * UTC offset is a whole number of hours, so its hours turn over on the UTC
 * hour; walking forward hour by hour lets Intl handle the DST shifts (a phase
 * boundary can sit 1 hour closer or further on those two nights). One timeout
 * to this moment replaces any polling.
 */
export function msUntilNextBostonPhase(date: Date = new Date()): number {
  const now = date.getTime();
  const current = bostonPhase(date);
  let t = Math.floor(now / HOUR_MS) * HOUR_MS + HOUR_MS;
  for (let i = 0; i < 26; i++, t += HOUR_MS) {
    if (bostonPhase(new Date(t)) !== current) return t - now;
  }
  return HOUR_MS;
}
