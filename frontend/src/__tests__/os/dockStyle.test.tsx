// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { useOSStore } from '@/store/osStore';
import { useThemeStore } from '@/store/themeStore';

vi.mock('@/components/os/Launchpad', () => ({ Launchpad: () => null }));
vi.mock('@/components/os/FirstVisitHint', () => ({ default: () => null }));

import Taskbar from '@/components/os/Taskbar';

/** The dock: theme glass, nested corners, running dots in one ink. */

const dock = () => document.querySelector<HTMLElement>('nav[aria-label="Dock"]')!;

beforeEach(() => {
  localStorage.clear();
  useOSStore.setState({ windows: [], activeWindowId: null, nextZIndex: 1000, windowCounter: 1, isBooted: false });
  useThemeStore.setState({ palette: 'color', mode: 'dark' });
});

describe('dock', () => {
  it('uses the theme glass with one shade-tinted shadow', () => {
    render(<Taskbar />);
    expect(dock().style.background).toBe('rgb(var(--glass) / 0.58)');
    expect(dock().style.boxShadow).toContain('rgb(var(--shade) / 0.55)');
    expect(dock().getAttribute('style')).not.toMatch(/50, ?50, ?93|0d1738/);
  });

  it('nests the corners: shelf 22, padding 8, gap 8', () => {
    render(<Taskbar />);
    expect(dock().className).toContain('rounded-[22px]');
    expect(dock().className).toContain('p-2');
    expect(dock().className).toContain('gap-2');
  });

  it('draws the running dot in one ink, outside the magnified button', () => {
    useOSStore.getState().openWindow('about-me');
    render(<Taskbar />);
    const button = document.querySelector<HTMLElement>('[data-dock-app="about-me"]')!;
    expect(button.getAttribute('aria-label')).toMatch(/^About Me, open/);
    expect(button.querySelector('[data-running-dot]')).toBeNull();
    const dot = button.parentElement!.querySelector<HTMLElement>('[data-running-dot]')!;
    expect(dot.className).toContain('bg-text');
    expect(dot.className).toContain('h-1 w-1');
    // The ink comes from the class alone; the inline style only carries the
    // centering and the appear motion.
    expect(dot.style.background).toBe('');
    expect(dot.style.backgroundColor).toBe('');
  });

  it('uses the same glass in the mono palette', () => {
    useThemeStore.setState({ palette: 'mono' });
    render(<Taskbar />);
    expect(dock().style.background).toBe('rgb(var(--glass) / 0.58)');
  });
});
