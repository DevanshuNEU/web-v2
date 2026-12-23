// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import AppTile from '@/components/shared/AppTile';
import { useThemeStore } from '@/store/themeStore';
import { COLOR_TILE } from '@/lib/appTile';

beforeEach(() => {
  useThemeStore.setState({ palette: 'color', mode: 'dark' });
});

const tileOf = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-app-tile]')!;

describe('AppTile', () => {
  it('renders the one slate tile from the theme tokens', () => {
    const { container } = render(<AppTile appType="about-me" size={56} />);
    const tile = tileOf(container);
    expect(tile.style.background).toBe(COLOR_TILE.background);
    expect(tile.style.borderRadius).toBe('26%');
    expect(tile.getAttribute('style')).not.toMatch(/oklch|50, ?50, ?93/);
    expect(tile.dataset.tilePalette).toBe('color');
  });

  it('inks every glyph the same: warm white outline, accent back layer', () => {
    const { container } = render(
      <>
        <AppTile appType="about-me" size={56} />
        <AppTile appType="github-activity" size={72} />
      </>
    );
    expect(container.querySelector('linearGradient')).toBeNull();
    const glyphs = [...container.querySelectorAll<SVGElement>('svg.glyph-two-tone')];
    expect(glyphs).toHaveLength(2);
    for (const g of glyphs) {
      expect(g.style.getPropertyValue('--glyph-front')).toBe('rgb(var(--tile-glyph))');
      expect(g.style.getPropertyValue('--glyph-back')).toBe('rgb(var(--color-accent-fill))');
    }
  });

  it('renders the graphite tile with a white glyph in mono', () => {
    useThemeStore.setState({ palette: 'mono' });
    const { container } = render(<AppTile appType="projects" size={56} />);
    const tile = tileOf(container);
    expect(tile.dataset.tilePalette).toBe('mono');
    expect(tile.style.background).toContain('rgb(42, 42, 46)');
    const glyph = container.querySelector('svg')!;
    expect(glyph.getAttribute('fill')).toBe('#fff');
  });
});
