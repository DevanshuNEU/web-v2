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

  it('starts with sound off, and keeps a choice until the page closes', () => {
    expect(isSoundEnabled()).toBe(false);
    setSoundEnabled(true);
    expect(isSoundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(isSoundEnabled()).toBe(false);
  });
});

describe('with storage that reads but refuses writes (a full quota)', () => {
  it('keeps the sound choice until the page closes', () => {
    vi.restoreAllMocks();
    localStorage.clear();
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    setSoundEnabled(true);
    expect(isSoundEnabled()).toBe(true);
    write.mockRestore();
    setSoundEnabled(false);
    expect(isSoundEnabled()).toBe(false);
    expect(localStorage.getItem('devos-sound-enabled')).toBe('false');
  });
});
