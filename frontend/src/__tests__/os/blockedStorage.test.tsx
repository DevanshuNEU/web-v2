// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isFirstVisit, markVisited } from '@/lib/firstVisit';
import { isSoundEnabled, setSoundEnabled } from '@/hooks/useSoundEffects';

/** Browsers that block site data throw on any localStorage access. */
beforeEach(() => {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError');
  });
});
afterEach(() => vi.restoreAllMocks());

describe('with browser storage blocked', () => {
  it('treats the visit as the first one', () => {
    expect(isFirstVisit()).toBe(true);
    expect(() => markVisited()).not.toThrow();
  });

  it('starts with sound off instead of crashing the menu bar', () => {
    expect(isSoundEnabled()).toBe(false);
    expect(() => setSoundEnabled(false)).not.toThrow();
  });
});
