// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

/**
 * usePageLoaded gates decoration (the phone wallpaper) until just after the
 * load event, so it never shares a slow connection with the first frame.
 */
const setReadyState = (value: DocumentReadyState) =>
  Object.defineProperty(document, 'readyState', { configurable: true, get: () => value });

async function freshModule() {
  vi.resetModules();
  return import('@/hooks/useHydrated');
}
async function freshHook() {
  return (await freshModule()).usePageLoaded;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  setReadyState('complete');
});

describe('usePageLoaded', () => {
  it('turns true 100ms after the load event', async () => {
    setReadyState('loading');
    const usePageLoaded = await freshHook();
    const { result } = renderHook(() => usePageLoaded());
    expect(result.current).toBe(false);

    act(() => { window.dispatchEvent(new Event('load')); });
    act(() => { vi.advanceTimersByTime(99); });
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(1); });
    expect(result.current).toBe(true);
  });

  it('still turns true when hydration finishes after the load event', async () => {
    setReadyState('loading');
    const usePageLoaded = await freshHook();
    setReadyState('complete'); // load fired before the first render subscribed
    const { result } = renderHook(() => usePageLoaded());
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(100); });
    expect(result.current).toBe(true);
  });

  it('is true at once on a page that had loaded before the module ran', async () => {
    setReadyState('complete');
    const usePageLoaded = await freshHook();
    const { result } = renderHook(() => usePageLoaded());
    expect(result.current).toBe(true);
  });
});

describe('pageSettled', () => {
  it('resolves 100ms after the load event, and at once on a settled page', async () => {
    setReadyState('loading');
    const { pageSettled } = await freshModule();
    let done = false;
    void pageSettled().then(() => { done = true; });
    window.dispatchEvent(new Event('load'));
    await vi.advanceTimersByTimeAsync(99);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);

    let again = false;
    void pageSettled().then(() => { again = true; });
    await Promise.resolve();
    expect(again).toBe(true);
  });
});
