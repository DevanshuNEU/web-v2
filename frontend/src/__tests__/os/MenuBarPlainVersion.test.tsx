// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { useOSStore } from '@/store/osStore';
import { useDeepLinkStore } from '@/store/deepLinkStore';

/**
 * The menu bar's "Plain version" link follows the focused window: its plain
 * page, on the item it shows, or About when nothing with a plain page is open.
 */

vi.mock('@/components/os/TrayMenus', () => ({ WifiTray: () => null, BatteryTray: () => null }));

import MenuBar from '@/components/os/MenuBar';

const plainLink = () => screen.getByRole('link', { name: 'Plain version' });

beforeEach(() => {
  useOSStore.setState({ windows: [], activeWindowId: null, nextZIndex: 1000, windowCounter: 1 });
  useDeepLinkStore.setState({ items: {} });
});

describe('MenuBar plain version link', () => {
  it('goes to About with no window open', () => {
    render(<MenuBar />);
    expect(plainLink()).toHaveAttribute('href', '/about');
    expect(plainLink()).toHaveAttribute('title', '/about');
  });

  it('goes to the post when Writing is focused on one', () => {
    act(() => {
      useOSStore.getState().openWindow('writing');
      useDeepLinkStore.getState().setItem('writing', 'rerankers-code-search');
    });
    render(<MenuBar />);
    expect(plainLink()).toHaveAttribute('href', '/writing/rerankers-code-search');
  });

  it('goes to the list when Projects is focused with no item', () => {
    act(() => {
      useOSStore.getState().openWindow('projects');
    });
    render(<MenuBar />);
    expect(plainLink()).toHaveAttribute('href', '/projects');
  });

  it('follows focus and falls back to About for an app with no plain page', () => {
    render(<MenuBar />);
    act(() => {
      useOSStore.getState().openWindow('projects');
      useDeepLinkStore.getState().setItem('projects', 'saar');
    });
    expect(plainLink()).toHaveAttribute('href', '/projects/saar');
    act(() => {
      useOSStore.getState().openWindow('terminal');
    });
    expect(plainLink()).toHaveAttribute('href', '/about');
  });
});
