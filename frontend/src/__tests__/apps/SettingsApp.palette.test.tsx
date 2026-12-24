// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import SettingsApp from '@/components/apps/SettingsApp';
import { useThemeStore, ZAKIM_WALLPAPERS } from '@/store/themeStore';
import { TOUR_STEPS, TOUR_STEPS_MOBILE } from '@/components/apps/HelpApp';

beforeEach(() => {
  useThemeStore.setState({ palette: 'color', mode: 'dark', followSystem: false, accentColor: '#FFB964' });
});

describe('palette naming', () => {
  it('offers Color before Mono in Preferences', () => {
    render(<SettingsApp />);
    const group = screen.getByRole('radiogroup', { name: 'Palette' });
    const options = [...group.querySelectorAll('[role="radio"]')].map((o) => o.textContent?.trim());
    expect(options).toEqual(['Color', 'Mono']);
  });

  it('describes each palette without calling either one Fun', () => {
    const { unmount } = render(<SettingsApp />);
    expect(screen.getByText('Slate tiles, two-tone icons, one accent.')).toBeInTheDocument();
    expect(screen.queryByText(/\bFun\b/)).toBeNull();
    unmount();
    useThemeStore.setState({ palette: 'mono' });
    render(<SettingsApp />);
    expect(screen.getByText('Black and white.')).toBeInTheDocument();
  });

  it('names the palettes Color or Mono in the Help tour', () => {
    const text = [...TOUR_STEPS, ...TOUR_STEPS_MOBILE].map((s) => s.body).join(' ');
    expect(text).toContain('Color or Mono');
    expect(text).not.toMatch(/\bFun\b/);
  });

  it('reports the mono palette as Mono, matching Settings', async () => {
    const { commandRegistry } = await import('@/lib/terminalCommands');
    const result = commandRegistry.neofetch([], { palette: 'mono' } as Parameters<typeof commandRegistry.neofetch>[1]);
    expect(JSON.stringify(result)).toMatch(/Theme:  Mono(?!chrome)/);
  });
});

describe('Preferences theme and wallpapers', () => {
  it('offers System, Light and Dark, with System selected while following the system', () => {
    useThemeStore.setState({ followSystem: true });
    render(<SettingsApp />);
    const group = screen.getByRole('radiogroup', { name: 'Theme' });
    const options = [...group.querySelectorAll('[role="radio"]')];
    expect(options.map((o) => o.textContent?.trim())).toEqual(['System', 'Light', 'Dark']);
    expect(options[0]).toHaveAttribute('aria-checked', 'true');
  });

  it('a manual pick persists the theme, and System follows the system again', () => {
    useThemeStore.setState({ followSystem: true, mode: 'dark' });
    render(<SettingsApp />);
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }));
    expect(useThemeStore.getState()).toMatchObject({ mode: 'light', followSystem: false });
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: 'System' }));
    expect(useThemeStore.getState().followSystem).toBe(true);
  });

  it('shows the three signature wallpapers first and keeps the rest under More', () => {
    useThemeStore.setState({ mode: 'dark', wallpaper: ZAKIM_WALLPAPERS.dark });
    render(<SettingsApp />);
    const signature = screen.getByTestId('wallpaper-grid-signature');
    expect([...signature.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual([
      'Use Zakim wallpaper',
      'Use Pressed disc wallpaper',
      'Use 665 queries wallpaper',
    ]);
    expect(screen.queryByTestId('wallpaper-grid-more')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByTestId('wallpaper-grid-more').querySelectorAll('button').length).toBeGreaterThan(0);
  });

  it('lists amber first and never says Blurple', () => {
    render(<SettingsApp />);
    const swatches = screen.getAllByRole('button', { name: /set accent/i });
    expect(swatches[0]).toHaveAccessibleName('Set accent amber');
    expect(screen.queryByText(/blurple/i)).toBeNull();
  });
});

describe('neofetch palette name', () => {
  it('reports the color palette as Color', async () => {
    const { commandRegistry } = await import('@/lib/terminalCommands');
    const result = commandRegistry.neofetch([], { palette: 'color' } as Parameters<typeof commandRegistry.neofetch>[1]);
    const text = JSON.stringify(result);
    expect(text).toContain('Theme:  Color');
    expect(text).not.toMatch(/\bFun\b/);
  });

  it('reports the mono palette as Mono, matching Settings', async () => {
    const { commandRegistry } = await import('@/lib/terminalCommands');
    const result = commandRegistry.neofetch([], { palette: 'mono' } as Parameters<typeof commandRegistry.neofetch>[1]);
    expect(JSON.stringify(result)).toMatch(/Theme:  Mono(?!chrome)/);
  });
});
