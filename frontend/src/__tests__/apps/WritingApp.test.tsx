// @vitest-environment jsdom

import '../setup/dom';
import { StrictMode } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act, waitFor, fireEvent, within } from '@testing-library/react';
import WritingApp, { clearWritingCache } from '@/components/apps/WritingApp';
import { useHandoffStore } from '@/store/handoffStore';
import { useDeepLinkStore } from '@/store/deepLinkStore';
import { useOSStore } from '@/store/osStore';
import { getAllPosts } from '@/data/posts';

const POSTS = getAllPosts();
const newest = POSTS[0];
const oldest = POSTS[POSTS.length - 1];

// jsdom has no container queries, so the scoped CSS always applies its narrow
// defaults and may hide the reading pane. Query the pane's parts directly, and
// ask for hidden roles inside it.
const title = () => document.querySelector('[data-wr-title]')?.textContent;
const hidden = { hidden: true } as const;
const reported = () => useDeepLinkStore.getState().items.writing;

const BODY = {
  blocks: [{ type: 'paragraph', content: [{ type: 'text', text: 'The body of the post.' }] }],
  minutes: 6,
};

function answerWith(body: unknown = BODY) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => body })));
}

/** A window of the given width, as the app's ResizeObserver sees it. */
function windowWidth(width: number) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private cb: ResizeObserverCallback) {}
      observe() {
        this.cb([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    },
  );
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn((media: string) => ({
    matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
  })));
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  clearWritingCache();
  useHandoffStore.setState({ pendingProject: null, pendingPath: null, pendingPost: null });
  useDeepLinkStore.setState({ items: {} });
  useOSStore.setState({ windows: [], activeWindowId: null, nextZIndex: 1000, windowCounter: 1 });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Writing window', () => {
  it('lists every post, newest first', () => {
    render(<WritingApp />);
    const rail = screen.getByRole('navigation', { name: 'Posts' });
    const rows = within(rail).getAllByRole('button');
    expect(rows.map((r) => r.getAttribute('data-wr-row'))).toEqual(POSTS.map((p) => p.slug));
    expect(rows[0]).toHaveTextContent(newest.title);
  });

  it('opens on the newest post and reports it for the link', () => {
    render(<WritingApp />);
    expect(title()).toBe(newest.title);
    expect(reported()).toBe(newest.slug);
  });

  it('opens the post another surface asked for, with no flash of the newest', () => {
    useHandoffStore.getState().setPendingPost(oldest.slug);
    render(<WritingApp />);
    expect(title()).toBe(oldest.title);
    expect(useHandoffStore.getState().pendingPost).toBeNull();
    expect(reported()).toBe(oldest.slug);
  });

  it('switches a window that is already open', async () => {
    render(<WritingApp />);
    act(() => useHandoffStore.getState().setPendingPost(oldest.slug));
    await waitFor(() => expect(title()).toBe(oldest.title));
    expect(reported()).toBe(oldest.slug);
    expect(useHandoffStore.getState().pendingPost).toBeNull();
  });

  it('shows the title and date at once, then the body and minutes', async () => {
    answerWith();
    render(<WritingApp />);
    expect(title()).toBe(newest.title);
    expect(screen.queryByText(/min read/)).not.toBeInTheDocument();
    expect(await screen.findByText('The body of the post.')).toBeInTheDocument();
    expect(screen.getByText(/6 min read/)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(`/api/writing/${newest.slug}`);
  });

  it('explains a failed load and links to the plain page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) })));
    render(<WritingApp />);
    const alert = await screen.findByRole('alert', hidden);
    expect(alert).toHaveTextContent('didn’t load');
    expect(alert).toHaveTextContent('The server answered 503.');
    expect(within(alert).getByRole('link', { name: 'Read on its own page', ...hidden })).toHaveAttribute(
      'href',
      `/writing/${newest.slug}`,
    );

    answerWith();
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again', ...hidden }));
    expect(await screen.findByText('The body of the post.')).toBeInTheDocument();
  });

  it('Next goes to the next older post', async () => {
    answerWith();
    render(<WritingApp />);
    fireEvent.click(await screen.findByRole('button', { name: /^Next/, ...hidden }));
    await waitFor(() => expect(title()).toBe(POSTS[1].title));
    expect(reported()).toBe(POSTS[1].slug);
  });

  it('opens the post’s project in Projects', async () => {
    render(<WritingApp />);
    const [link] = screen.getAllByRole('button', { name: /^Project: /, ...hidden });
    fireEvent.click(link);
    expect(useHandoffStore.getState().pendingProject).toBe(newest.project);
    expect(useOSStore.getState().windows.map((w) => w.appType)).toEqual(['projects']);
  });

  it('arrow keys move between posts', () => {
    render(<WritingApp />);
    const rows = within(screen.getByRole('navigation', { name: 'Posts' })).getAllByRole('button');
    rows[0].focus();
    fireEvent.keyDown(rows[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[1]);
    expect(title()).toBe(POSTS[1].title);
  });
});

describe('Writing in a narrow window', () => {
  beforeEach(() => windowWidth(500));

  it('shows the list first and reports no post', () => {
    render(<WritingApp />);
    expect(screen.getByRole('navigation', { name: 'Posts' })).toBeInTheDocument();
    expect(reported()).toBeNull();
  });

  it('opens a post, then goes back to the list', async () => {
    render(<WritingApp />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(oldest.title.slice(0, 20)) }));
    expect(title()).toBe(oldest.title);
    await waitFor(() => expect(reported()).toBe(oldest.slug));
    expect(document.activeElement).toBe(document.querySelector('[data-wr-title]'));

    fireEvent.click(screen.getByRole('button', { name: 'All writing', ...hidden }));
    await waitFor(() => expect(reported()).toBeNull());
  });

  it('falls back to the list for an unknown post', () => {
    useHandoffStore.getState().setPendingPost('no-such-post');
    render(<WritingApp />);
    expect(reported()).toBeNull();
    expect(useHandoffStore.getState().pendingPost).toBeNull();
  });
});

describe('Writing on the phone', () => {
  it('lists every post, newest first', () => {
    render(<WritingApp variant="mobile" />);
    const rows = screen.getAllByRole('button').filter((b) => POSTS.some((p) => b.textContent?.includes(p.title)));
    expect(rows.map((r) => POSTS.findIndex((p) => r.textContent?.includes(p.title)))).toEqual(POSTS.map((_, i) => i));
    expect(reported()).toBeNull();
  });

  it('pushes the requested post once, even under StrictMode', async () => {
    useHandoffStore.getState().setPendingPost(oldest.slug);
    render(
      <StrictMode>
        <WritingApp variant="mobile" />
      </StrictMode>,
    );
    await waitFor(() => expect(title()).toBe(oldest.title));
    expect(document.querySelectorAll('[data-wr-title]')).toHaveLength(1);
    expect(useHandoffStore.getState().pendingPost).toBeNull();
    await waitFor(() => expect(reported()).toBe(oldest.slug));

    fireEvent.click(screen.getByRole('button', { name: /^Back/ }));
    await waitFor(() => expect(reported()).toBeNull());
  });

  it('ignores an unknown post', () => {
    useHandoffStore.getState().setPendingPost('no-such-post');
    render(<WritingApp variant="mobile" />);
    expect(title()).toBeUndefined();
    expect(useHandoffStore.getState().pendingPost).toBeNull();
  });
});
