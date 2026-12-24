// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

/**
 * The plain pages' "Open in devOS" link lands on the matching window and
 * item, and falls back to the plain desktop for a path with no window.
 */

const nav = vi.hoisted(() => ({ pathname: '/' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

import OpenInDevOS from '@/app/(site)/_components/OpenInDevOS';

function hrefAt(pathname: string | null) {
  nav.pathname = pathname;
  const { unmount } = render(<OpenInDevOS>Open in devOS</OpenInDevOS>);
  const href = screen.getByRole('link', { name: 'Open in devOS' }).getAttribute('href');
  unmount();
  return href;
}

describe('OpenInDevOS', () => {
  beforeEach(() => {
    nav.pathname = '/';
  });

  it('opens Writing on the post', () => {
    expect(hrefAt('/writing/rerankers-code-search')).toBe('/?app=writing&post=rerankers-code-search');
  });

  it('opens Projects on the project', () => {
    expect(hrefAt('/projects/saar')).toBe('/?app=projects&item=saar');
  });

  it('opens About for /about', () => {
    expect(hrefAt('/about')).toBe('/?app=about');
  });

  it('opens a list page without an item', () => {
    expect(hrefAt('/writing')).toBe('/?app=writing');
  });

  it('falls back to the desktop for a path with no window', () => {
    expect(hrefAt('/nowhere/at/all')).toBe('/');
    expect(hrefAt(null)).toBe('/');
  });

  it('drops an unknown item but keeps the window', () => {
    expect(hrefAt('/writing/no-such-post')).toBe('/?app=writing');
  });
});
