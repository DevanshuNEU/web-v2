// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { useThemeStore, AMBER, BLURPLE } from '@/store/themeStore';

const root = document.documentElement;
const prop = (name: string) => root.style.getPropertyValue(name);

beforeEach(() => {
  root.removeAttribute('style');
  useThemeStore.setState({ palette: 'color', accentColor: AMBER, mode: 'dark' });
});

describe('ThemeProvider accent', () => {
  it('leaves amber to the stylesheet, which has a value per theme', () => {
    render(<ThemeProvider><div /></ThemeProvider>);
    expect(prop('--color-accent')).toBe('');
    expect(prop('--color-accent-fill')).toBe('');
  });

  it('treats a saved blurple default like amber', () => {
    useThemeStore.setState({ accentColor: BLURPLE, mode: 'light' });
    render(<ThemeProvider><div /></ThemeProvider>);
    expect(prop('--color-accent')).toBe('');
  });

  it('writes a custom accent with readable ink on its fill', () => {
    render(<ThemeProvider><div /></ThemeProvider>);
    act(() => useThemeStore.setState({ accentColor: '#FF9500' }));
    expect(prop('--color-accent')).toBe('255 149 0');
    expect(prop('--color-accent-fill')).toBe('255 149 0');
    expect(prop('--color-on-accent')).toBe('42 26 6');
    act(() => useThemeStore.setState({ accentColor: '#5856D6' }));
    expect(prop('--color-on-accent')).toBe('255 255 255');
  });

  it('clears the inline accent when the visitor goes back to amber', () => {
    useThemeStore.setState({ accentColor: '#FF9500' });
    render(<ThemeProvider><div /></ThemeProvider>);
    act(() => useThemeStore.setState({ accentColor: AMBER }));
    expect(prop('--color-accent')).toBe('');
  });

  it('draws mono in graphite with window-colored ink on fills', () => {
    useThemeStore.setState({ palette: 'mono', mode: 'light' });
    render(<ThemeProvider><div /></ThemeProvider>);
    expect(prop('--color-accent')).toBe('23 34 42');
    expect(prop('--color-on-accent')).toBe('248 250 250');
  });
});
