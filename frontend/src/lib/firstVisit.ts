/**
 * The first-visit flag, shared by the desktop and the phone shell. Browsers can
 * block storage outright, and that must never stop a shell from mounting.
 */

const FIRST_VISIT_KEY = 'devos-first-visit';

/** With storage blocked every visit looks like the first, so About Me opens. */
export function isFirstVisit(): boolean {
  try { return !localStorage.getItem(FIRST_VISIT_KEY); } catch { return true; }
}

export function markVisited(): void {
  try { localStorage.setItem(FIRST_VISIT_KEY, '1'); } catch { /* storage unavailable */ }
}
