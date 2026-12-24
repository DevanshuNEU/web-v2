// @vitest-environment jsdom

import '../setup/dom';
import { Profiler } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';

/**
 * The Zakim wallpaper is live: its sky follows Boston's hour and it drifts
 * with the pointer. Under reduced motion or a touch pointer it must not move
 * at all, and a pointer move must never re-render React.
 */

const env = vi.hoisted(() => ({ reduced: false, fine: true }));

vi.mock('framer-motion', async (orig) => ({
  ...(await orig<typeof import('framer-motion')>()),
  useReducedMotion: () => env.reduced,
}));
vi.mock('@/hooks/usePalette', () => ({ useIsMono: () => false, usePalette: () => 'color' }));

import { AnimatedBackground } from '@/components/os/AnimatedBackground';
import { ParallaxProvider } from '@/components/os/ParallaxProvider';
import { useThemeStore, ZAKIM_WALLPAPERS } from '@/store/themeStore';

const realMatchMedia = window.matchMedia;

function mount() {
  let commits = 0;
  const view = render(
    <ParallaxProvider>
      <Profiler id="bg" onRender={() => commits++}>
        <AnimatedBackground />
      </Profiler>
    </ParallaxProvider>
  );
  const layer = () => view.container.querySelector<HTMLElement>('[data-wallpaper-layer]')!;
  const srcs = () => [...view.container.querySelectorAll('img')].map((i) => i.getAttribute('src'));
  return { view, layer, srcs, commits: () => commits };
}

function move(x: number, y: number) {
  const e = new Event('pointermove') as PointerEvent;
  Object.assign(e, { clientX: x, clientY: y });
  window.dispatchEvent(e);
}

beforeEach(() => {
  env.reduced = false;
  env.fine = true;
  window.matchMedia = ((q: string) => ({
    matches: q.includes('pointer: fine') ? env.fine : false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
  useThemeStore.setState({ wallpaper: ZAKIM_WALLPAPERS.dark });
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-12-23T23:00:00Z')); // 18:00 in Boston, dusk
});

afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = realMatchMedia;
});

describe('Zakim sky clock', () => {
  it("paints the file for Boston's phase", () => {
    vi.setSystemTime(new Date('2026-12-24T03:00:00Z')); // 22:00, night
    const { srcs } = mount();
    expect(srcs()).toEqual(['/wallpapers/zakim-dark-desktop-night.webp']);
  });

  it('cross-fades to the next phase at the boundary, with one timeout', async () => {
    HTMLImageElement.prototype.decode = () => Promise.resolve();
    const { srcs } = mount();
    expect(srcs()).toEqual(['/wallpapers/zakim-dark-desktop-dusk.webp']);
    expect(vi.getTimerCount()).toBe(1);
    await act(async () => {
      vi.advanceTimersByTime(2 * 60 * 60 * 1000 + 1000); // past 20:00
    });
    await act(async () => {});
    expect(srcs()).toContain('/wallpapers/zakim-dark-desktop-night.webp');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('schedules nothing while the tab is hidden', () => {
    mount();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(vi.getTimerCount()).toBe(0);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(vi.getTimerCount()).toBe(1);
  });

  it('falls back to the baked still when a phase file fails', () => {
    const { view, srcs } = mount();
    act(() => {
      view.container.querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(srcs()).toEqual(['/wallpapers/zakim-dark-desktop.webp']);
  });
});

describe('Wallpaper parallax', () => {
  it('drifts with the pointer as a transform, without a React render', async () => {
    const { layer, commits } = mount();
    expect(layer().style.transform).toContain('scale(1.03)');
    const before = layer().style.transform;
    const rendered = commits();
    act(() => move(1440, 900));
    await act(async () => {
      vi.useRealTimers();
      await new Promise((r) => setTimeout(r, 300));
    });
    expect(layer().style.transform).not.toBe(before);
    expect(commits()).toBe(rendered);
  });

  it('has no transform at all under reduced motion', () => {
    env.reduced = true;
    const { layer } = mount();
    act(() => move(1440, 900));
    expect(layer().style.transform).toBe('');
  });

  it('has no transform on a touch screen', () => {
    env.fine = false;
    const { layer } = mount();
    act(() => move(1440, 900));
    expect(layer().style.transform).toBe('');
  });

  it('ignores pointer moves while the tab is hidden', async () => {
    const { layer } = mount();
    const before = layer().style.transform;
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => move(1440, 900));
    await act(async () => {
      vi.useRealTimers();
      await new Promise((r) => setTimeout(r, 300));
    });
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    expect(layer().style.transform).toBe(before);
  });
});
