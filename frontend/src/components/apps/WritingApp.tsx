'use client';

/**
 * WritingApp - the posts at /writing, read inside devOS.
 *
 * Built for one job: read a post comfortably and know where its evidence is.
 * The first screen answers, in order: what is this post (the title), is it
 * worth my time (date and minutes), where is the proof (project and source
 * links, under the meta line and again in the footer).
 *
 * Desktop window, wide: a 15rem rail of posts beside a reading column capped
 * at 34rem (about 66 characters a line). The selected post is the one another
 * surface asked for (handoffStore.pendingPost), else the newest.
 * Narrow window (under 640px): the list first; a post replaces it, with an
 * "All writing" control back. Layout keys off the WINDOW through container
 * queries (the scoped <style> below), never the viewport.
 *
 * Phone: a MobilePushView list that pushes each post.
 *
 * Bodies: titles and dates come from data/posts.ts and render at once. The
 * parsed body comes from /api/writing/<slug>, a static JSON file per post
 * built at build time, and is cached for the session. A placeholder appears
 * only if the body takes longer than 250ms.
 *
 * Deep links: the app reports the post it shows (or null on the list) to
 * deepLinkStore. Turning that into a URL is someone else's job.
 */

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getAllPosts, getPostBySlug, formatPostDate, type Post } from '@/data/posts';
import { projectMeta } from '@/data/projectMeta';
import type { Block } from '@/lib/markdown';
import type { PostBodyResponse } from '@/app/api/writing/[slug]/route';
import Prose from '@/components/site/Prose';
import MobilePushView, { useMobileNavigation, type PushViewEntry } from '@/components/mobile/ui/MobilePushView';
import MobileSection from '@/components/mobile/ui/MobileSection';
import { useHandoffStore } from '@/store/handoffStore';
import { useDeepLinkStore } from '@/store/deepLinkStore';
import { useMobileStore } from '@/store/mobileStore';
import { openAppWindow } from '@/lib/windowFocus';
import { withReduced } from '@/lib/motion';

/** Newest first. */
const POSTS = getAllPosts();

/** Under this window width the list and the post take turns. */
const NARROW_PX = 640;

/** How long a body may take before the placeholder shows. */
const PLACEHOLDER_DELAY_MS = 250;

/** A slug we have a post for, or null. */
function knownSlug(slug: string | null | undefined): string | null {
  return slug && getPostBySlug(slug) ? slug : null;
}

/** Next in reading order: the next older post, wrapping to the newest. */
function nextPost(slug: string): Post | null {
  if (POSTS.length < 2) return null;
  const i = POSTS.findIndex(p => p.slug === slug);
  return POSTS[(i + 1) % POSTS.length];
}

// ---------------------------------------------------------------------------
// Bodies - fetched once per post, kept for the session.
// ---------------------------------------------------------------------------

type BodyState =
  | { status: 'loading' }
  | { status: 'ready'; blocks: Block[]; minutes: number }
  | { status: 'error'; reason: string };

const bodyCache = new Map<string, PostBodyResponse>();

/** Test hook: forget every fetched body. */
export function clearWritingCache() {
  bodyCache.clear();
}

class BodyError extends Error {}

async function loadBody(slug: string): Promise<PostBodyResponse> {
  let res: Response;
  try {
    res = await fetch(`/api/writing/${slug}`);
  } catch {
    throw new BodyError('The request failed before the server answered.');
  }
  if (!res.ok) throw new BodyError(`The server answered ${res.status}.`);
  const data = (await res.json().catch(() => null)) as Partial<PostBodyResponse> | null;
  if (!data || !Array.isArray(data.blocks) || typeof data.minutes !== 'number') {
    throw new BodyError('The server sent something other than a post.');
  }
  const body = { blocks: data.blocks, minutes: data.minutes };
  bodyCache.set(slug, body);
  return body;
}

function usePostBody(slug: string): { state: BodyState; retry: () => void } {
  const [result, setResult] = useState<{ slug: string; state: BodyState } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (bodyCache.has(slug)) return;
    let cancelled = false;
    loadBody(slug).then(
      body => {
        if (!cancelled) setResult({ slug, state: { status: 'ready', ...body } });
      },
      (err: unknown) => {
        if (cancelled) return;
        const reason = err instanceof BodyError ? err.message : 'The server sent something other than a post.';
        setResult({ slug, state: { status: 'error', reason } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  const cached = bodyCache.get(slug);
  const state: BodyState = cached
    ? { status: 'ready', ...cached }
    : result && result.slug === slug
      ? result.state
      : { status: 'loading' };

  const retry = () => {
    setResult(null);
    setAttempt(n => n + 1);
  };
  return { state, retry };
}

/** True once `on` has held for `ms`. Keeps a fast load from flashing a placeholder. */
function useDelayed(on: boolean, ms: number): boolean {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setElapsed(true), ms);
    return () => {
      clearTimeout(t);
      setElapsed(false);
    };
  }, [on, ms]);
  return on && elapsed;
}

// ---------------------------------------------------------------------------
// Scoped, window-dynamic layout CSS.
//
// The root is a named container (`writing`) as wide as the window body, so
// the rail and the back control key off the window. The reading pane is its
// own container (`wrstage`), so the title and padding size against the column.
// ---------------------------------------------------------------------------

const SCOPED_CSS = `
[data-writing-root] { container: writing / inline-size; display: flex; height: 100%; overflow: hidden; }
[data-writing-root] [data-wr-rail] { flex: 1 1 auto; min-width: 0; overflow-y: auto; }
[data-writing-root] [data-wr-stage] { display: none; }
[data-writing-root][data-reading='true'] [data-wr-rail] { display: none; }
[data-writing-root][data-reading='true'] [data-wr-stage] { display: block; }

[data-wr-stage], [data-wr-phone-stage] { container: wrstage / inline-size; }
[data-wr-pad] { padding: 1rem 1.25rem 3rem; }
[data-wr-title] {
  font-size: var(--text-title);
  line-height: var(--leading-title);
  letter-spacing: -0.012em;
}

@container writing (min-width: ${NARROW_PX}px) {
  [data-writing-root][data-reading] [data-wr-rail] {
    display: block;
    flex: 0 0 15rem;
    border-right: 1px solid rgb(var(--color-border));
  }
  [data-writing-root][data-reading] [data-wr-stage] { display: block; flex: 1 1 0%; min-width: 0; }
  [data-wr-desc], [data-wr-back] { display: none; }
}

@container wrstage (min-width: 520px) {
  [data-wr-pad] { padding: 2rem 2.25rem 4rem; }
  [data-wr-title] {
    font-size: var(--text-head);
    line-height: var(--leading-head);
    letter-spacing: -0.018em;
  }
}
@container wrstage (min-width: 760px) {
  [data-wr-pad] { padding: 3rem 3rem 5rem; }
}
`;

// ---------------------------------------------------------------------------
// The post - shared by the desktop window and the phone.
// ---------------------------------------------------------------------------

const linkClass =
  'inline-flex items-center underline underline-offset-4 decoration-text-secondary ' +
  'transition-colors hover:decoration-text';

function Evidence({
  post,
  onOpenProject,
  size,
}: {
  post: Post;
  onOpenProject: (projectKey: string) => void;
  size: 'desktop' | 'mobile';
}) {
  const project = post.project ? projectMeta[post.project] : undefined;
  if (!project && !post.sourceUrl) return null;
  const sourceIsGitHub = post.sourceUrl?.startsWith('https://github.com/') ?? false;
  const hit = size === 'mobile' ? 'min-h-[44px]' : 'min-h-[32px]';
  return (
    <p className="flex flex-wrap gap-x-6 text-text">
      {project && post.project && (
        <button
          type="button"
          onClick={() => onOpenProject(post.project!)}
          className={`${linkClass} ${hit} text-left`}
        >
          Project: {project.displayName}
        </button>
      )}
      {post.sourceUrl && (
        <a href={post.sourceUrl} target="_blank" rel="noopener noreferrer" className={`${linkClass} ${hit}`}>
          {sourceIsGitHub ? 'Data and code on GitHub' : 'Data and code'}
        </a>
      )}
    </p>
  );
}

function BodyPlaceholder() {
  // Still bars, no shimmer: a calm shape of the text to come.
  const widths = ['100%', '96%', '88%', '100%', '72%', '0', '100%', '92%', '64%'];
  return (
    <div aria-hidden className="flex flex-col gap-3">
      {widths.map((w, i) =>
        w === '0' ? (
          <span key={i} className="h-3" />
        ) : (
          <span key={i} className="h-3 rounded bg-text/[0.06]" style={{ width: w }} />
        ),
      )}
    </div>
  );
}

function LoadError({ slug, reason, onRetry }: { slug: string; reason: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <p className="text-body text-text">
        The text of this post didn’t load. {reason} Try again, or read it on its own page.
      </p>
      <p className="flex flex-wrap items-center gap-x-6 text-ui">
        <button type="button" onClick={onRetry} className={`${linkClass} min-h-[32px] font-medium text-text`}>
          Try again
        </button>
        <a
          href={`/writing/${slug}`}
          target="_blank"
          rel="noopener"
          className={`${linkClass} min-h-[32px] font-medium text-text`}
        >
          Read on its own page
        </a>
      </p>
    </div>
  );
}

function PostArticle({
  post,
  size,
  titleRef,
  onNext,
  onOpenProject,
}: {
  post: Post;
  size: 'desktop' | 'mobile';
  titleRef?: RefObject<HTMLHeadingElement | null>;
  onNext: (next: Post) => void;
  onOpenProject: (projectKey: string) => void;
}) {
  const { state, retry } = usePostBody(post.slug);
  const loading = state.status === 'loading';
  const showPlaceholder = useDelayed(loading, PLACEHOLDER_DELAY_MS);
  const next = nextPost(post.slug);
  const textSize = size === 'mobile' ? 'text-body' : 'text-ui';

  return (
    <article data-wr-article className="mx-auto w-full max-w-[34rem]">
      <header className="flex flex-col gap-3">
        <h1
          ref={titleRef}
          tabIndex={-1}
          data-wr-title
          className="font-display text-text text-balance [overflow-wrap:normal] focus:outline-none"
        >
          {post.title}
        </h1>
        <p className="text-body text-text-secondary">
          <time dateTime={post.datePublished}>{formatPostDate(post.datePublished)}</time>
          {state.status === 'ready' && <span>, {state.minutes} min read</span>}
        </p>
        <div className={textSize}>
          <Evidence post={post} onOpenProject={onOpenProject} size={size} />
        </div>
      </header>

      <div className="mt-8" aria-busy={loading || undefined}>
        {loading && <span className="sr-only" role="status">Loading the post</span>}
        {showPlaceholder && <BodyPlaceholder />}
        {state.status === 'ready' && <Prose blocks={state.blocks} variant="window" />}
        {state.status === 'error' && <LoadError slug={post.slug} reason={state.reason} onRetry={retry} />}
      </div>

      {state.status === 'ready' && (
        <footer className="mt-14 flex flex-col gap-6 border-t border-border pt-6">
          <div className={textSize}>
            <Evidence post={post} onOpenProject={onOpenProject} size={size} />
          </div>
          {next && (
            <button
              type="button"
              onClick={() => onNext(next)}
              className="group flex flex-col gap-1 rounded-lg text-left"
            >
              <span className="text-ui text-text-secondary">Next</span>
              <span
                className="text-lead font-medium text-text text-balance underline decoration-transparent underline-offset-4
                           transition-colors group-hover:decoration-text"
              >
                {next.title}
              </span>
            </button>
          )}
        </footer>
      )}
    </article>
  );
}

// ---------------------------------------------------------------------------
// Desktop window
// ---------------------------------------------------------------------------

const RAIL_MARKER_ID = 'writing-rail-active';

function RailRow({
  post,
  active,
  reduced,
  onSelect,
}: {
  post: Post;
  active: boolean;
  reduced: boolean | null;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      data-wr-row={post.slug}
      aria-current={active ? 'true' : undefined}
      className={`group relative isolate flex w-full flex-col gap-1 rounded-lg px-3 py-2.5 text-left
                  transition-colors duration-150 focus-visible:-outline-offset-2
                  ${active ? '' : 'hover:bg-text/[0.04]'}`}
    >
      {active && (
        <motion.span
          layoutId={RAIL_MARKER_ID}
          aria-hidden
          className="absolute inset-0 -z-10 rounded-lg bg-text/[0.08]"
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40, mass: 0.6 }}
        />
      )}
      <span
        className={`text-ui font-medium text-pretty transition-colors
                    ${active ? 'text-text' : 'text-text-secondary group-hover:text-text'}`}
      >
        {post.title}
      </span>
      <span data-wr-desc className="line-clamp-2 text-ui text-text-secondary">
        {post.description}
      </span>
      <time dateTime={post.datePublished} className="text-caption text-text-secondary">
        {formatPostDate(post.datePublished)}
      </time>
    </button>
  );
}

function WritingDesktop() {
  const reduced = useReducedMotion();
  // A window opened from search or a link starts on that post, with no flash
  // of the newest one.
  const [requested] = useState(() => knownSlug(useHandoffStore.getState().pendingPost));
  const [selected, setSelected] = useState<string>(() => requested ?? POSTS[0].slug);
  const [reading, setReading] = useState(requested !== null);
  const [narrow, setNarrow] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const railRef = useRef<HTMLUListElement>(null);
  const focusNext = useRef<'title' | 'row' | null>(null);

  // The layout follows container queries; this only tells the deep link
  // whether the list or a post is what the visitor sees.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const apply = (w: number) => {
      if (w > 0) setNarrow(w < NARROW_PX);
    };
    apply(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([entry]) => apply(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A window that is already open goes to the requested post, then clears the
  // request. An unknown slug falls back to the list.
  const pendingPost = useHandoffStore(s => s.pendingPost);
  useEffect(() => {
    if (!pendingPost) return;
    useHandoffStore.getState().setPendingPost(null);
    const slug = knownSlug(pendingPost);
    if (slug) {
      setSelected(slug);
      setReading(true);
    } else {
      setReading(false);
    }
  }, [pendingPost]);

  const shown = narrow && !reading ? null : selected;
  useEffect(() => {
    useDeepLinkStore.getState().setItem('writing', shown);
  }, [shown]);

  // A new post starts at its top.
  useEffect(() => {
    if (stageRef.current) stageRef.current.scrollTop = 0;
  }, [selected]);

  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === 'title') titleRef.current?.focus({ preventScroll: true });
    if (target === 'row') {
      railRef.current?.querySelector<HTMLElement>(`[data-wr-row="${selected}"]`)?.focus({ preventScroll: true });
    }
  }, [selected, reading]);

  const open = (slug: string, moveFocus: boolean) => {
    if (moveFocus) focusNext.current = 'title';
    setSelected(slug);
    setReading(true);
  };

  const back = () => {
    focusNext.current = 'row';
    setReading(false);
  };

  const openProject = (key: string) => {
    useHandoffStore.getState().setPendingProject(key);
    openAppWindow('projects');
  };

  // Up and down move between posts; in the wide layout the post follows.
  const onRailKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const rows = Array.from(railRef.current?.querySelectorAll<HTMLButtonElement>('[data-wr-row]') ?? []);
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    if (at === -1) return;
    e.preventDefault();
    const to =
      e.key === 'Home' ? 0
      : e.key === 'End' ? rows.length - 1
      : Math.min(rows.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)));
    rows[to].focus();
    if (!narrow) setSelected(POSTS[to].slug);
  };

  const post = getPostBySlug(selected) ?? POSTS[0];

  return (
    <div ref={rootRef} data-writing-root data-reading={reading ? 'true' : 'false'}>
      <style>{SCOPED_CSS}</style>

      <nav data-wr-rail aria-label="Posts" className="bg-surface">
        <ul ref={railRef} onKeyDown={onRailKey} className="flex flex-col gap-0.5 px-2 py-2">
          {POSTS.map(p => (
            <li key={p.slug}>
              <RailRow
                post={p}
                active={p.slug === selected}
                reduced={reduced}
                onSelect={() => open(p.slug, narrow)}
              />
            </li>
          ))}
        </ul>
      </nav>

      <div ref={stageRef} data-wr-stage className="h-full overflow-y-auto">
        <div data-wr-pad>
          <button
            type="button"
            data-wr-back
            onClick={back}
            className="-ml-1 mb-4 inline-flex min-h-[32px] items-center gap-1 pr-2 text-ui text-text-secondary
                       transition-colors hover:text-text"
          >
            <ChevronLeft size={16} strokeWidth={1.75} aria-hidden />
            All writing
          </button>
          <motion.div
            key={post.slug}
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1, transition: withReduced({ duration: 0.18, ease: [0.23, 1, 0.32, 1] }, reduced) }}
          >
            <PostArticle
              post={post}
              size="desktop"
              titleRef={titleRef}
              onNext={n => open(n.slug, true)}
              onOpenProject={openProject}
            />
          </motion.div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Phone - list root view and the pushed post.
// ---------------------------------------------------------------------------

/**
 * Which posts are on the phone's stack, so the deep link names the one on
 * top and goes back to null when the last one pops. Each pushed view adds an
 * entry on mount and removes it on unmount (StrictMode-safe: the pair runs
 * twice and nets out).
 */
interface PhoneStack {
  enter: (slug: string) => () => void;
}
const PhoneStackContext = createContext<PhoneStack | null>(null);

let pushCount = 0;

function postView(post: Post): PushViewEntry {
  pushCount += 1;
  return {
    id: `post-${post.slug}-${pushCount}`,
    title: post.card.title,
    element: <PhonePost slug={post.slug} />,
  };
}

function PhonePost({ slug }: { slug: string }) {
  const nav = useMobileNavigation();
  const stack = useContext(PhoneStackContext);
  useEffect(() => stack?.enter(slug), [stack, slug]);

  const post = getPostBySlug(slug);
  if (!post) return null;

  const openProject = (key: string) => {
    useHandoffStore.getState().setPendingProject(key);
    useMobileStore.getState().openApp('projects');
  };

  return (
    <div data-wr-phone-stage className="h-full overflow-y-auto">
      <div data-wr-pad>
        <PostArticle post={post} size="mobile" onNext={n => nav.push(postView(n))} onOpenProject={openProject} />
      </div>
    </div>
  );
}

function PhoneList() {
  const nav = useMobileNavigation();

  // Search or a link opens one post: push it, once.
  const pendingPost = useHandoffStore(s => s.pendingPost);
  useEffect(() => {
    // Read the store, not the render: StrictMode runs this twice, and a second
    // push would need a second Back.
    const requested = useHandoffStore.getState().pendingPost;
    if (!requested) return;
    useHandoffStore.getState().setPendingPost(null);
    const post = getPostBySlug(requested);
    if (post) nav.push(postView(post));
  }, [pendingPost, nav]);

  return (
    <div className="h-full overflow-y-auto pb-4">
      <MobileSection>
        {POSTS.map(p => (
          <button
            key={p.slug}
            type="button"
            onClick={() => nav.push(postView(p))}
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-text/[0.06]"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-body font-medium text-text text-pretty">{p.title}</span>
              <span className="mt-0.5 line-clamp-2 text-ui text-text-secondary">{p.description}</span>
              <time dateTime={p.datePublished} className="mt-1 block text-caption text-text-secondary">
                {formatPostDate(p.datePublished)}
              </time>
            </span>
            <ChevronRight size={18} strokeWidth={2.2} aria-hidden className="flex-shrink-0 text-text-tertiary" />
          </button>
        ))}
      </MobileSection>
    </div>
  );
}

function WritingPhone() {
  const entries = useRef<{ slug: string }[]>([]);
  const stack = useMemo<PhoneStack>(() => {
    const report = () => {
      const top = entries.current[entries.current.length - 1];
      useDeepLinkStore.getState().setItem('writing', top?.slug ?? null);
    };
    return {
      enter: (slug) => {
        const entry = { slug };
        entries.current.push(entry);
        report();
        return () => {
          entries.current = entries.current.filter(e => e !== entry);
          report();
        };
      },
    };
  }, []);

  // The list is what shows first.
  useEffect(() => {
    if (entries.current.length === 0) useDeepLinkStore.getState().setItem('writing', null);
  }, []);

  return (
    <PhoneStackContext.Provider value={stack}>
      <style>{SCOPED_CSS}</style>
      <MobilePushView rootView={{ id: 'writing-list', title: 'Writing', element: <PhoneList /> }} />
    </PhoneStackContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function WritingApp({ variant }: { variant?: 'desktop' | 'mobile' } = {}) {
  return variant === 'mobile' ? <WritingPhone /> : <WritingDesktop />;
}
