// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import PhoneWallpaper from '@/components/mobile/PhoneWallpaper';
import LockScreen from '@/components/mobile/LockScreen';
import IdentityWidget from '@/components/mobile/IdentityWidget';
import AppIcon from '@/components/mobile/AppIcon';
import PageDots from '@/components/mobile/PageDots';
import { useThemeStore, ZAKIM_WALLPAPERS } from '@/store/themeStore';
import { wallpapers } from '@/data/wallpapers';

/**
 * The phone paints the real phone crop of the wallpaper (not a flat
 * gradient), the lock screen shows the same picture with a plain green
 * availability dot, and labels on the wallpaper use the on-wall ink with its
 * halo instead of black pills.
 */

beforeEach(() => {
  useThemeStore.setState({ mode: 'dark', palette: 'color', wallpaper: ZAKIM_WALLPAPERS.dark });
});

function wallpaperImage(container: HTMLElement) {
  return container.querySelector<HTMLImageElement>('[data-phone-wallpaper] img');
}

describe('phone wallpaper', () => {
  it('paints the phone crop of the wallpaper', () => {
    const { container } = render(<PhoneWallpaper />);
    expect(wallpaperImage(container)?.getAttribute('src')).toBe('/wallpapers/zakim-dark-phone.webp');
  });

  it('follows the theme to the light crop', () => {
    useThemeStore.setState({ mode: 'light', wallpaper: ZAKIM_WALLPAPERS.light });
    const { container } = render(<PhoneWallpaper />);
    expect(wallpaperImage(container)?.getAttribute('src')).toBe('/wallpapers/zakim-light-phone.webp');
  });

  it('the only wallpapers are the signature ones, each with a desktop file, a phone crop and a thumbnail', () => {
    expect(wallpapers.map((w) => w.id)).toEqual([
      'zakim-dark',
      'zakim-light',
      'disc-dark',
      'disc-light',
      'threads-dark',
      'threads-light',
    ]);
    for (const w of wallpapers) {
      expect(w.imageUrl).toMatch(/-desktop\.webp$/);
      expect(w.phoneImageUrl).toMatch(/-phone\.webp$/);
      expect(w.thumbnail).toMatch(/^\/wallpapers\/previews\//);
    }
  });
});

describe('lock screen', () => {
  it('shows the phone wallpaper, the clock in the display face and a green dot', () => {
    const { container } = render(<LockScreen />);
    expect(wallpaperImage(container)?.getAttribute('src')).toBe('/wallpapers/zakim-dark-phone.webp');
    expect(container.querySelector('.font-display')?.textContent).toMatch(/^\d{1,2}:\d{2}$/);
    expect(container.querySelector('.bg-success')).not.toBeNull();
    // No accent status pill, no looping pulse.
    expect(container.querySelector('.rounded-full.border')).toBeNull();
    expect(container.querySelector('.animate-pulse')).toBeNull();
  });
});

describe('labels on the wallpaper', () => {
  it('icon labels take the on-wall ink and halo', () => {
    render(<AppIcon appType="about-me" onOpen={() => {}} label="About Me" />);
    const label = screen.getByText('About Me');
    expect(label).toHaveClass('text-on-wall', 'on-wall-shadow');
    expect(label.className).not.toMatch(/bg-(black|white)\//);
  });

  it('the identity card joins role and city with a comma, not a middle dot', () => {
    render(<IdentityWidget onOpen={() => {}} />);
    expect(screen.getByText(/Engineer, Boston, MA/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('·');
  });

  it('the search glyph by the page dots is a 44px button', () => {
    let went = false;
    render(<PageDots count={2} active={0} onLibrary={() => { went = true; }} />);
    const button = screen.getByRole('button', { name: 'Search apps' });
    expect(button).toHaveClass('h-11', 'w-11');
    button.click();
    expect(went).toBe(true);
  });
});
