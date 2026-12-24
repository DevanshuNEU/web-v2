// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { useOSStore } from '@/store/osStore';
import { useThemeStore } from '@/store/themeStore';
import Window from '@/components/os/Window';
import { ease } from '@/lib/motion';

/**
 * Window chrome: one opaque material, the shadow token pair (no navy Stripe
 * recipe, no accent ring), corners clipped by an inner frame, a 44px title bar
 * that stays opaque when inactive, and hairlined traffic lights.
 */

function Host() {
  const wins = useOSStore((s) => s.windows);
  return (
    <>
      {wins.map((w) => (
        <Window key={w.id} window={w}>
          <div />
        </Window>
      ))}
    </>
  );
}

const windows = () => [...document.querySelectorAll<HTMLElement>('[data-window]')];
const lights = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[data-traffic-light]')];

beforeEach(() => {
  useOSStore.setState({ windows: [], activeWindowId: null, nextZIndex: 1000, windowCounter: 1, isBooted: false });
  useThemeStore.setState({ palette: 'color', mode: 'dark' });
});

describe('window chrome', () => {
  it('uses the opaque window color with no glass, border or blur', () => {
    useOSStore.getState().openWindow('about-me');
    render(<Host />);
    const el = windows()[0];
    expect(el.className).toContain('bg-window');
    expect(el.className).not.toContain('glass');
    expect(el.className.split(/\s+/).filter((c) => c.startsWith('border'))).toEqual([]);
    expect(el.style.backdropFilter ?? '').toBe('');
    expect(el.querySelector('.app-content')!.className).not.toContain('bg-surface');
  });

  it('gives the active window the active shadow token and no accent ring', () => {
    useOSStore.getState().openWindow('about-me');
    render(<Host />);
    const el = windows()[0];
    expect(el.className).toContain('shadow-window');
    expect(el.className).not.toContain('shadow-window-inactive');
    expect(el.className).toContain('rounded-[14px]');
    expect(el.style.boxShadow).toBe('');
  });

  it('gives inactive windows the inactive shadow token', () => {
    useOSStore.getState().openWindow('about-me');
    useOSStore.getState().openWindow('projects');
    render(<Host />);
    expect(windows()[0].className).toContain('shadow-window-inactive');
    expect(windows()[1].className).not.toContain('shadow-window-inactive');
  });

  it('drops the shadow and the radius when maximized', () => {
    useOSStore.getState().openWindow('about-me');
    useOSStore.getState().maximizeWindow(useOSStore.getState().windows[0].id);
    render(<Host />);
    const el = windows()[0];
    expect(el.className).toContain('rounded-none');
    expect(el.className).toContain('shadow-none');
    expect(el.className).not.toContain('shadow-window');
    expect(el.hasAttribute('data-maximized')).toBe(true);
  });

  it('clips the title bar and the app inside a frame, with the resize handles outside it', () => {
    useOSStore.getState().openWindow('about-me');
    render(<Host />);
    const el = windows()[0];
    const frame = el.querySelector<HTMLElement>('[data-window-frame]')!;
    expect(frame.parentElement).toBe(el);
    expect(frame.className).toContain('overflow-clip');
    expect(frame.style.borderRadius).toBe('inherit');
    expect(frame.querySelector('.app-content')).not.toBeNull();
    expect(frame.querySelector('div.cursor-move')).not.toBeNull();
    const handles = [...el.querySelectorAll('[data-resize]')];
    expect(handles).toHaveLength(8);
    handles.forEach((h) => expect(frame.contains(h)).toBe(false));
  });

  it('keeps an inactive title bar opaque and dims only the title', () => {
    useOSStore.getState().openWindow('about-me');
    useOSStore.getState().openWindow('projects');
    render(<Host />);
    const [back, front] = windows();
    const bar = back.querySelector<HTMLElement>('div.cursor-move')!;
    expect(bar.className).toContain('h-11');
    expect(bar.className).not.toContain('opacity');
    expect(bar.className).not.toContain('border-b');
    const title = (w: HTMLElement) => w.querySelector<HTMLElement>(`#${CSS.escape(w.getAttribute('aria-labelledby')!)}`)!;
    expect(title(back).className).toContain('opacity-60');
    expect(title(front).className).not.toContain('opacity-60');
    expect(title(front).className).toContain('text-ui');
  });

  it('titles windows without ".app" or a file extension', () => {
    useOSStore.getState().openWindow('about-me');
    useOSStore.getState().openWindow('resume');
    render(<Host />);
    expect(windows().map((w) => w.getAttribute('aria-labelledby') && document.getElementById(w.getAttribute('aria-labelledby')!)!.textContent))
      .toEqual(['About Me', 'Resume']);
  });

  it('shows the current title for a window restored from an older saved layout', () => {
    useOSStore.getState().openWindow('about-me');
    useOSStore.setState((s) => ({ windows: s.windows.map((w) => ({ ...w, title: 'About Me.app' })) }));
    render(<Host />);
    const el = windows()[0];
    expect(document.getElementById(el.getAttribute('aria-labelledby')!)!.textContent).toBe('About Me');
  });

  it('rings the traffic lights with the spec fills in the color palette', () => {
    useOSStore.getState().openWindow('about-me');
    render(<Host />);
    const [close, min, zoom] = lights(windows()[0]);
    expect(close.style.background).toBe('oklch(0.68 0.2 27)');
    expect(min.style.background).toBe('oklch(0.84 0.16 84)');
    expect(zoom.style.background).toBe('oklch(0.76 0.19 145)');
    [close, min, zoom].forEach((l) => expect(l.style.boxShadow).toBe('inset 0 0 0 0.5px rgb(0 0 0 / 0.18)'));
    expect(close.style.transition).toBe('background-color 150ms cubic-bezier(0.25, 1, 0.5, 1)');
  });

  it('greys out the traffic lights of an inactive window and hides their glyphs', () => {
    useOSStore.getState().openWindow('about-me');
    useOSStore.getState().openWindow('projects');
    render(<Host />);
    const inactive = lights(windows()[0]);
    expect(inactive).toHaveLength(3);
    inactive.forEach((l) => {
      expect(l.style.background).toBe('rgb(var(--color-text) / 0.22)');
      expect(l.querySelector('svg')).toBeNull();
    });
  });

  it('keeps the mono traffic lights as they were', () => {
    useThemeStore.setState({ palette: 'mono' });
    useOSStore.getState().openWindow('about-me');
    render(<Host />);
    const [close] = lights(windows()[0]);
    expect(close.className).toContain('bg-black/45');
    expect(close.style.background).toBe('');
  });

  it('exposes the easing curve', () => {
    expect(ease.stripe).toEqual([0.25, 1, 0.5, 1]);
  });
});
