/**
 * Changelog data - single source of truth for devOS release history.
 *
 * Consumed by:
 *   - ChangelogApp.tsx (desktop + mobile editorial release index)
 *
 * Releases are ordered newest-first; the first entry is the latest release.
 * CURRENT_VERSION below is the version every other surface shows.
 * Each release carries a semantic version, a human date, a serif codename,
 * a one-line summary, and a list of typed changes.
 *
 * Change types are rendered as uppercase mono labels (FEATURE / FIX / PERF /
 * REFACTOR / RELEASE), never colored chips or icons. The editorial house
 * language is strictly monochrome.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ChangeType = 'feature' | 'fix' | 'perf' | 'refactor' | 'release';

export interface ChangeEntry {
  type: ChangeType;
  text: string;
}

export interface Release {
  /** Semantic version, e.g. "2.2.0". Rendered with a leading "v". */
  version: string;
  /** Human-readable release date, e.g. "May 2026". */
  date: string;
  /** Serif codename for the release, e.g. "Pocket". */
  codename: string;
  /** One-line summary of the release. */
  summary: string;
  /** Typed change entries shipped in this release. */
  changes: ChangeEntry[];
  /** Marks a major / milestone release for a restrained mono tag. */
  highlight?: boolean;
}

// ---------------------------------------------------------------------------
// Change-type labels - uppercase mono, no color, no icon.
// ---------------------------------------------------------------------------

export const CHANGE_TYPES: ChangeType[] = [
  'feature',
  'fix',
  'perf',
  'refactor',
  'release',
];

export const CHANGE_TYPE_LABEL: Record<ChangeType, string> = {
  feature:  'Feature',
  fix:      'Fix',
  perf:     'Perf',
  refactor: 'Refactor',
  release:  'Release',
};

// ---------------------------------------------------------------------------
// Releases - newest first.
// ---------------------------------------------------------------------------

export const RELEASES: Release[] = [
  {
    version: '2.5.0',
    date: 'Dec 2026',
    codename: 'Cable Stay',
    summary:
      'The Arcade is one night in Boston now: Light the Bridge, Amber Line and Topping Out, next to Main Character.',
    highlight: true,
    changes: [
      { type: 'feature', text: 'The Arcade opens on one scene, with a place for each game and your best under it' },
      { type: 'feature', text: 'Light the Bridge replaces Type Racer. You type on the code itself, every right key lights a cable, and a ghost car drives your best run' },
      { type: 'feature', text: 'Sigma Snake is now Amber Line: drive a night train, pick up riders, and keep your streak before each ring runs out' },
      { type: 'feature', text: 'Aura Tower is now Topping Out: a tower goes up across from the Zakim, from dusk through night to morning' },
      { type: 'feature', text: 'Your saved bests and the leaderboards carry over' },
      { type: 'feature', text: 'Every game has its own link, and search and the terminal open it directly' },
      { type: 'fix', text: 'A pasted snippet no longer counts as a run, and WPM no longer spikes in the first seconds' },
      { type: 'fix', text: 'Tetris is gone. The name and the look belong to someone else' },
    ],
  },
  {
    version: '2.4.0',
    date: 'Dec 2026',
    codename: 'Clear Path',
    summary:
      'A calmer first visit, search that finds things, and a desktop you can use from the keyboard.',
    highlight: true,
    changes: [
      { type: 'feature', text: 'Search puts matching apps, skills, projects and posts first, and opens the exact one you pick. Asking Devanshu is still there, below the matches' },
      { type: 'feature', text: 'A first visit shows one short hint, once, instead of several at the same time' },
      { type: 'feature', text: 'Opening a window or phone app moves keyboard focus into it, and closing it puts you back where you were' },
      { type: 'fix', text: 'Links inside a window open in front of it, not behind it' },
      { type: 'fix', text: 'The Contact window opens tall enough to show the Send button' },
      { type: 'fix', text: 'Smaller text in light mode is darker and easier to read' },
      { type: 'fix', text: 'The phone lock screen shows right away instead of fading in from black' },
      { type: 'fix', text: 'The site loads in browsers that block site storage' },
      { type: 'fix', text: 'Activity keeps loading when GitHub turns down its access token' },
      { type: 'fix', text: 'The role reads the same everywhere, and Main Character is set in Austin on its Arcade card' },
      { type: 'perf', text: 'All six wallpapers together dropped from 9.9 MB to under 0.6 MB' },
    ],
  },
  {
    version: '2.3.0',
    date: 'Oct 2026',
    codename: 'Fact Check',
    summary:
      'Every claim checked against the code, a writing section, and apps that respond to their window like real apps.',
    highlight: true,
    changes: [
      { type: 'feature', text: 'Writing at /writing, with three posts: rerankers in code search, LLM judges versus code checks, and why I built OpenCodeIntel' },
      { type: 'feature', text: 'Each app also has a plain web page on www that search engines can read, with one Person identity in the structured data' },
      { type: 'feature', text: 'Windows resize from every edge and open sized to your screen; app layouts follow the window, not the browser' },
      { type: 'feature', text: 'The boot animation plays once per visit and stays quiet on refresh' },
      { type: 'fix', text: 'Project, resume and About text checked line by line against the code and the resume PDF' },
      { type: 'fix', text: 'Activity leaves out forks and repos that are not portfolio work, and says so when GitHub is unavailable instead of showing zeros' },
      { type: 'fix', text: 'Turning analytics off now stops PostHog too, and the choice is remembered' },
      { type: 'fix', text: 'Cmd+K opens search reliably; shortcuts the browser reserves moved to Option' },
    ],
  },
  {
    version: '2.2.0',
    date: 'May 2026',
    codename: 'Pocket',
    summary:
      'Sprint 4. devOS gets a phone. Full iOS-style mobile shell with native-feeling apps, gestures, and live GitHub data.',
    highlight: true,
    changes: [
      { type: 'feature', text: 'PhoneShell + LockScreen: iOS-style mobile shell with paged home screen, dock, and swipe-up unlock' },
      { type: 'feature', text: 'Mobile primitives: MobileBottomSheet, MobilePushView (with iOS edge-swipe-back), MobileListRow, MobileSection, MobileSegmented' },
      { type: 'feature', text: 'Native mobile variants for Projects, Resume, Contact, File Explorer, Terminal, and Games' },
      { type: 'feature', text: 'GitHub Activity app: live contribution heatmap, recent events, and active repos backed by /api/github/activity' },
      { type: 'feature', text: 'Visible "Done" button in open apps + system-back gesture closes the app instead of leaving the page' },
      { type: 'feature', text: 'Fluid type tokens (clamp-based) so heroes scale smoothly from 360px Android to desktop' },
      { type: 'feature', text: 'File Explorer star counts now stream live from /api/github/repos: no more stale snapshots' },
      { type: 'refactor', text: 'ErrorBoundary wraps each mobile app host so a single crash does not blank the shell' },
    ],
  },
  {
    version: '2.1.0',
    date: 'Mar 2026',
    codename: 'Constellation',
    summary:
      "Sprint 3 lands. New apps, skill tree, file explorer, and a changelog you're reading right now.",
    highlight: true,
    changes: [
      { type: 'feature', text: 'RPG Skill Tree with SVG node graph, animated connections, and level indicators' },
      { type: 'feature', text: 'File Explorer with macOS Finder layout, project detail panels, and category filtering' },
      { type: 'feature', text: 'Resume app with section navigation, timeline experience view, and download link' },
      { type: 'feature', text: 'Changelog app: the release history you are reading' },
      { type: 'refactor', text: 'All Zustand store subscriptions migrated to granular selectors for React 19 compatibility' },
      { type: 'fix', text: 'AnalyticsApp infinite render loop resolved with polling pattern via getState()' },
      { type: 'perf', text: 'WindowManager defers analytics tracking out of React commit phase via setTimeout' },
    ],
  },
  {
    version: '2.0.0',
    date: 'Feb 2026',
    codename: 'Horizon',
    summary:
      'Complete rebuild from v1. New architecture, new design system, new everything.',
    highlight: true,
    changes: [
      { type: 'release', text: 'devOS v2: full ground-up rebuild in Next.js 15 with React 19 and App Router' },
      { type: 'feature', text: 'Desktop OS simulator with draggable, resizable windows and Cmd+W shortcuts' },
      { type: 'feature', text: 'macOS-style dock with spring physics magnification effect' },
      { type: 'feature', text: 'Boot sequence animation with terminal-style log lines' },
      { type: 'feature', text: 'PostHog analytics with transparent live dashboard in Analytics.app' },
      { type: 'feature', text: 'Snake game with responsive canvas and high score persistence' },
      { type: 'feature', text: 'Desktop wallpapers with picker, including the posthog-clean default' },
      { type: 'feature', text: 'Notification center with idle-triggered welcome toast' },
      { type: 'feature', text: 'Dark/light mode with system preference detection and animated transitions' },
      { type: 'feature', text: 'Contact form with Resend email delivery and real validation' },
    ],
  },
  {
    version: '1.3.2',
    date: 'Nov 2025',
    codename: 'Patchwork',
    summary: 'Mostly fixes. The kind of release you do at 11pm on a Tuesday.',
    changes: [
      { type: 'fix', text: 'Resume section scroll position no longer resets when switching tabs' },
      { type: 'fix', text: 'Project cards now show correct tech stacks (the Java one was lying)' },
      { type: 'perf', text: 'Reduced bundle size by 18KB by tree-shaking unused Lucide icons' },
      { type: 'fix', text: 'Mobile viewport no longer overflows on Safari 17' },
    ],
  },
  {
    version: '1.3.0',
    date: 'Oct 2025',
    codename: 'Velocity',
    summary: 'Performance pass. The site got fast. Like, actually fast.',
    changes: [
      { type: 'perf', text: 'Migrated to Next.js 15 with React Server Components for static sections' },
      { type: 'perf', text: 'Added route-level code splitting. First meaningful paint dropped by 40%' },
      { type: 'feature', text: 'Added dynamic OG image generation for social sharing' },
      { type: 'feature', text: 'Structured data (JSON-LD) for SEO and Google rich results' },
    ],
  },
  {
    version: '1.2.0',
    date: 'Aug 2025',
    codename: 'Reflection',
    summary: 'About Me got a proper redesign. Less wall of text, more human.',
    changes: [
      { type: 'feature', text: 'About Me redesigned with sidebar navigation and section-based layout' },
      { type: 'feature', text: 'What Excites Me section: actual opinions, not buzzwords' },
      { type: 'feature', text: 'Currently section with real-time status from Notion' },
      { type: 'refactor', text: 'Projects section rebuilt with filterable grid and modal details' },
    ],
  },
  {
    version: '1.0.0',
    date: 'Jun 2025',
    codename: 'Launch',
    summary: "It's alive. First public release. Definitely no bugs.",
    changes: [
      { type: 'release', text: 'Initial public release of devanshuchicholikar.com' },
      { type: 'feature', text: 'Static portfolio with About, Projects, Skills, and Contact sections' },
      { type: 'feature', text: 'Responsive layout with Tailwind CSS' },
      { type: 'feature', text: 'GitHub Actions CI/CD pipeline to Vercel' },
    ],
  },
];

/**
 * The version devOS shows everywhere: neofetch, Preferences, the phone's
 * Settings. Derived from the newest release, so adding one updates them all.
 */
export const CURRENT_VERSION = RELEASES[0].version;
