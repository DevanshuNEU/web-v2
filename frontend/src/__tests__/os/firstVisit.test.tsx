// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import FirstVisitHint, { DELAY_MS, HINT_SEEN_KEY, SHOW_MS } from '@/components/os/FirstVisitHint';
import NotificationCenter from '@/components/os/NotificationCenter';
import AppLoader from '@/components/os/AppLoader';
import { registerLaunchpadButton } from '@/lib/dockRegistry';
import { useOSStore } from '@/store/osStore';
import { useNotificationStore } from '@/store/notificationStore';

const HINT = 'All apps live here';
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const frames = () => act(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
let unregister: () => void;

beforeEach(() => {
  // requestAnimationFrame stays real: exit animations finish on it.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  localStorage.clear();
  useNotificationStore.setState({ notifications: [] });
  useOSStore.setState({ windows: [], activeWindowId: null });
  unregister = registerLaunchpadButton(() => ({ left: 500, top: 700, width: 48, height: 48 }) as DOMRect) as unknown as () => void;
});
afterEach(() => { unregister?.(); vi.useRealTimers(); });

describe('first visit guide', () => {
  it('shows once, then never again in this browser', () => {
    const first = render(<FirstVisitHint launchpadOpen={false} />);
    expect(screen.queryByText(HINT)).toBeNull();
    tick(DELAY_MS);
    expect(screen.getByText(HINT)).toBeInTheDocument();
    first.unmount(); // a reload while it is still up counts as seen
    render(<FirstVisitHint launchpadOpen={false} />);
    tick(DELAY_MS + 1000);
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it('leaves on "Got it"', async () => {
    render(<FirstVisitHint launchpadOpen={false} />);
    tick(DELAY_MS);
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    await frames();
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it('times out on its own', async () => {
    render(<FirstVisitHint launchpadOpen={false} />);
    tick(DELAY_MS);
    tick(SHOW_MS);
    await frames();
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it('waits while a window covers its spot, without using up its one showing', () => {
    useOSStore.setState({ windows: [{ id: 'about-me-1', title: 'About', appType: 'about-me', isOpen: true, isMinimized: false, isMaximized: false, zIndex: 1, position: { x: 100, y: 60 }, size: { width: 900, height: 700 } }] });
    render(<FirstVisitHint launchpadOpen={false} />);
    tick(DELAY_MS + SHOW_MS);
    expect(screen.queryByText(HINT)).toBeNull();
    expect(localStorage.getItem(HINT_SEEN_KEY)).toBeNull();
    act(() => useOSStore.setState({ windows: [] }));
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  it('is not needed once the Launchpad has been opened', () => {
    const { rerender } = render(<FirstVisitHint launchpadOpen={false} />);
    rerender(<FirstVisitHint launchpadOpen />);
    rerender(<FirstVisitHint launchpadOpen={false} />);
    tick(DELAY_MS);
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it('is the only guide: no welcome toast and no idle nudge', () => {
    render(<NotificationCenter />);
    tick(60_000);
    expect(useNotificationStore.getState().notifications).toEqual([]);
  });
});

describe('AppLoader', () => {
  it('stays blank for a normal load, then says Loading', () => {
    render(<AppLoader />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    tick(500);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });
});
