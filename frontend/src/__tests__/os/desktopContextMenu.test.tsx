// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

/**
 * Right-click (desktop context menu) regression test.
 *
 * The menu is wired with Radix `<ContextMenuTrigger asChild>`, which clones its
 * child to attach the contextmenu handler to a real DOM element. If a
 * context-only wrapper (e.g. ParallaxProvider) is ever inserted between the
 * trigger and the desktop <div>, the trigger has no host node to bind to and
 * right-click silently breaks. This test renders the REAL Desktop composition
 * (heavy leaf children mocked out) and asserts right-click opens the menu.
 */

// Heavy leaf children — render nothing so Desktop mounts fast. We keep the real
// DesktopContextMenu and ParallaxProvider, which are what this test exercises.
vi.mock('@/components/os/AnimatedBackground', () => ({ AnimatedBackground: () => null }));
vi.mock('@/components/os/Taskbar', () => ({ default: () => null }));
vi.mock('@/components/os/MenuBar', () => ({ default: () => null }));
vi.mock('@/components/os/DesktopIcons', () => ({ default: () => null }));
vi.mock('@/hooks/useKeyboardShortcuts', () => ({ useKeyboardShortcuts: () => {} }));
vi.mock('@/hooks/useMagnetic', () => ({ useMagneticField: () => {} }));

import Desktop from '@/components/os/Desktop';
import WindowManager from '@/components/os/WindowManager';
import { appRegistry } from '@/lib/appRegistry';

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  );
  // Radix menus poke pointer-capture / scroll APIs jsdom doesn't implement.
  Element.prototype.hasPointerCapture = vi.fn(() => false) as never;
  Element.prototype.setPointerCapture = vi.fn() as never;
  Element.prototype.releasePointerCapture = vi.fn() as never;
  Element.prototype.scrollIntoView = vi.fn() as never;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('desktop right-click context menu', () => {
  it('opens the context menu on right-click of the desktop', async () => {
    const { container } = render(<Desktop><div data-testid="content" /></Desktop>);

    // The desktop surface is the trigger's bound host element.
    const surface = container.querySelector('.min-h-screen');
    expect(surface).not.toBeNull();

    fireEvent.contextMenu(surface as Element);

    // A menu item only renders once the trigger successfully opened the menu.
    expect(await screen.findByText('search devOS')).toBeInTheDocument();
  });

  it('leaves right-clicks inside a window to the browser', async () => {
    render(
      <Desktop>
        <div data-window>
          <a href="https://example.com" data-testid="link">a link</a>
        </div>
      </Desktop>
    );
    const notPrevented = fireEvent.contextMenu(screen.getByTestId('link'));
    // fireEvent returns false when a handler called preventDefault.
    expect(notPrevented).toBe(true);
    await new Promise(r => setTimeout(r, 20));
    expect(screen.queryByText('search devOS')).not.toBeInTheDocument();
  });

  it('leaves focus in the window an item opened', async () => {
    appRegistry['about-me'].component = (() => <p>about</p>) as unknown as (typeof appRegistry)['about-me']['component'];
    const { container } = render(<Desktop><WindowManager /></Desktop>);
    fireEvent.contextMenu(container.querySelector('.min-h-screen')!);
    const item = (await screen.findByText('open About Me')).closest<HTMLElement>('[role="menuitem"]')!;
    item.focus();
    fireEvent.keyDown(item, { key: 'Enter' });
    await waitFor(() => expect(screen.queryByText('open About Me')).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toHaveAttribute('data-window'));
  });
});
