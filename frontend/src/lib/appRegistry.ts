/**
 * App Registry — Single source of truth for all devOS apps.
 *
 * Adding a new app:
 *   1. Add the AppType to shared/types.ts
 *   2. Create the component in components/apps/
 *   3. Add an entry here — that's it.
 *
 * WindowManager, Taskbar, Launchpad, and osStore all consume this registry.
 */

import { lazy } from 'react';
import React from 'react';
import {
  Activity,
  BarChart3,
  Mail,
  Terminal,
  Gamepad2,
  Settings,
  ScrollText,
  Github,
  Compass,
  LifeBuoy,
  MessageSquare,
} from 'lucide-react';
import {
  IdentificationCard,
  Folders,
  Article,
  ReadCvLogo,
  ChartBar as PhChartBar,
  Compass as PhCompass,
  GameController as PhGameController,
  GearSix as PhGearSix,
  GithubLogo as PhGithubLogo,
  Lifebuoy as PhLifebuoy,
  PaperPlaneTilt as PhPaperPlaneTilt,
  Pulse as PhPulse,
  Scroll as PhScroll,
  Sparkle as PhSparkle,
  TerminalWindow as PhTerminalWindow,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react';
import type { AppType } from '../../../shared/types';

// Phosphor icon wrappers — bake in the weight so AppIcon gets the right visual style
const AboutMeIcon = (props: React.SVGProps<SVGSVGElement> & { size?: number }) =>
  React.createElement(IdentificationCard, { ...props, weight: 'duotone' } as Parameters<typeof IdentificationCard>[0]);
const ProjectsIcon = (props: React.SVGProps<SVGSVGElement> & { size?: number }) =>
  React.createElement(Folders, { ...props, weight: 'fill' } as Parameters<typeof Folders>[0]);
const ResumeIcon = (props: React.SVGProps<SVGSVGElement> & { size?: number }) =>
  React.createElement(ReadCvLogo, { ...props, weight: 'duotone' } as Parameters<typeof ReadCvLogo>[0]);
const WritingIcon = (props: React.SVGProps<SVGSVGElement> & { size?: number }) =>
  React.createElement(Article, { ...props, weight: 'duotone' } as Parameters<typeof Article>[0]);
import { appLabels } from '@/data/copy';

export interface AppRegistration {
  /** Lazy-loaded React component */
  component: React.LazyExoticComponent<React.ComponentType>;
  /** Lucide icon component */
  icon: React.ElementType;
  /** Phosphor glyph drawn on the app tile (duotone weight). */
  glyph: PhosphorIcon;
  /** Default window size; shrunk to fit smaller screens when the window opens */
  defaultSize: { width: number; height: number };
  /** Default window position, or 'center' to center it in the desktop area */
  defaultPosition: { x: number; y: number } | 'center';
  /** Smallest size the user can resize to (defaults to DEFAULT_MIN_SIZE, 380x300) */
  minSize?: { width: number; height: number };
  /** Pin to the dock (always visible even when not running) */
  pinnedToDock: boolean;
  /** Show in the Launchpad */
  launchpad: boolean;
}

// ---------------------------------------------------------------------------
// Lazy-loaded app components
// ---------------------------------------------------------------------------

const loaders = {
  'about-me': () => import('@/components/apps/AboutMeApp'),
  'projects': () => import('@/components/apps/ProjectsApp'),
  'writing': () => import('@/components/apps/WritingApp'),
  'skills-dashboard': () => import('@/components/apps/SkillsDashboardApp'),
  'analytics': () => import('@/components/apps/AnalyticsApp'),
  'contact': () => import('@/components/apps/ContactApp'),
  'terminal': () => import('@/components/apps/TerminalApp'),
  'games': () => import('@/components/apps/GamesApp'),
  'display-options': () => import('@/components/apps/SettingsApp'),
  'resume': () => import('@/components/apps/ResumeApp'),
  'changelog': () => import('@/components/apps/ChangelogApp'),
  'github-activity': () => import('@/components/apps/GitHubActivityApp'),
  'browser': () => import('@/components/apps/BrowserApp'),
  'help': () => import('@/components/apps/HelpApp'),
  'dev-ai': () => import('@/components/apps/DevAiApp'),
} satisfies Record<AppType, () => Promise<{ default: React.ComponentType }>>;

const components = Object.fromEntries(
  Object.entries(loaders).map(([appType, load]) => [appType, lazy(load)])
) as Record<AppType, React.LazyExoticComponent<React.ComponentType>>;

/**
 * Resolve once an app's code is ready and at least `minMs` has passed, so a
 * window that opens by itself opens filled in. Gives up waiting after `maxMs`
 * (slow network, failed chunk): the window then opens with its own loading or
 * error state. Call it early to start the download.
 */
export function whenAppReady(appType: AppType, minMs: number, maxMs: number): Promise<void> {
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  const loaded = loaders[appType]().then(() => {}, () => {});
  return Promise.race([Promise.all([loaded, wait(minMs)]).then(() => {}), wait(maxMs)]);
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

export const appRegistry: Record<AppType, AppRegistration> = {
  'about-me': {
    component: components['about-me'],
    icon: AboutMeIcon,
    glyph: IdentificationCard,
    // Left of center so the wallpaper keeps a side to itself (fitWindow
    // shrinks and clamps it on smaller screens).
    defaultSize: { width: 860, height: 640 },
    defaultPosition: { x: 112, y: 72 },
    pinnedToDock: true,
    launchpad: true,
  },
  'projects': {
    component: components['projects'],
    icon: ProjectsIcon,
    glyph: Folders,
    defaultSize: { width: 1000, height: 700 },
    defaultPosition: { x: 150, y: 70 },
    pinnedToDock: true,
    launchpad: true,
  },
  'writing': {
    component: components['writing'],
    icon: WritingIcon,
    glyph: Article,
    // Wide enough for the post list beside a 34rem reading column.
    defaultSize: { width: 920, height: 700 },
    defaultPosition: { x: 180, y: 64 },
    pinnedToDock: true,
    launchpad: true,
  },
  'skills-dashboard': {
    component: components['skills-dashboard'],
    icon: Activity,
    glyph: PhPulse,
    defaultSize: { width: 880, height: 640 },
    defaultPosition: { x: 200, y: 90 },
    pinnedToDock: false,
    launchpad: true,
  },
  'analytics': {
    component: components['analytics'],
    icon: BarChart3,
    glyph: PhChartBar,
    defaultSize: { width: 960, height: 680 },
    defaultPosition: { x: 240, y: 80 },
    pinnedToDock: false,
    launchpad: false,
  },
  'contact': {
    component: components['contact'],
    icon: Mail,
    glyph: PhPaperPlaneTilt,
    // Tall enough for the Send button with every field showing an error.
    defaultSize: { width: 600, height: 700 },
    defaultPosition: { x: 300, y: 70 },
    pinnedToDock: true,
    launchpad: true,
  },
  'terminal': {
    component: components['terminal'],
    icon: Terminal,
    glyph: PhTerminalWindow,
    defaultSize: { width: 760, height: 480 },
    defaultPosition: { x: 180, y: 140 },
    pinnedToDock: false,
    launchpad: true,
  },
  'games': {
    component: components['games'],
    icon: Gamepad2,
    glyph: PhGameController,
    defaultSize: { width: 680, height: 640 },
    defaultPosition: { x: 220, y: 90 },
    minSize: { width: 420, height: 460 },
    pinnedToDock: false,
    launchpad: true,
  },
  'display-options': {
    component: components['display-options'],
    icon: Settings,
    glyph: PhGearSix,
    defaultSize: { width: 720, height: 600 },
    defaultPosition: { x: 350, y: 100 },
    // Reached from the right-click menu and the Launchpad; the dock stays for content.
    pinnedToDock: false,
    launchpad: true,
  },
  'resume': {
    component: components['resume'],
    icon: ResumeIcon,
    glyph: ReadCvLogo,
    defaultSize: { width: 880, height: 720 },
    defaultPosition: { x: 200, y: 60 },
    pinnedToDock: true,
    launchpad: true,
  },
  'changelog': {
    component: components['changelog'],
    icon: ScrollText,
    glyph: PhScroll,
    defaultSize: { width: 720, height: 620 },
    defaultPosition: { x: 250, y: 100 },
    pinnedToDock: false,
    launchpad: true,
  },
  'github-activity': {
    component: components['github-activity'],
    icon: Github,
    glyph: PhGithubLogo,
    defaultSize: { width: 880, height: 660 },
    defaultPosition: { x: 180, y: 80 },
    pinnedToDock: true,
    launchpad: true,
  },
  'browser': {
    component: components['browser'],
    icon: Compass,
    glyph: PhCompass,
    defaultSize: { width: 1040, height: 720 },
    defaultPosition: { x: 160, y: 60 },
    minSize: { width: 480, height: 360 },
    pinnedToDock: false,
    launchpad: true,
  },
  'help': {
    component: components['help'],
    icon: LifeBuoy,
    glyph: PhLifebuoy,
    defaultSize: { width: 860, height: 640 },
    defaultPosition: { x: 200, y: 80 },
    pinnedToDock: false,
    launchpad: true,
  },
  'dev-ai': {
    component: components['dev-ai'],
    icon: MessageSquare,
    glyph: PhSparkle,
    defaultSize: { width: 560, height: 640 },
    defaultPosition: { x: 320, y: 100 },
    // A phone app and a desktop window, reached from the dock, Command-K and
    // the Launchpad.
    pinnedToDock: true,
    launchpad: true,
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Get app label/title from copy system, falling back to registry defaults */
export function getAppLabel(appType: AppType) {
  return appLabels[appType] ?? { title: appType, windowTitle: appType, description: '' };
}

/** Get apps pinned to the dock */
export function getPinnedApps() {
  return (Object.entries(appRegistry) as [AppType, AppRegistration][])
    .filter(([, reg]) => reg.pinnedToDock)
    .map(([appType, reg]) => ({ appType, ...reg }));
}

/** Get all apps that should appear in the Launchpad */
export function getLaunchpadApps() {
  return (Object.entries(appRegistry) as [AppType, AppRegistration][])
    .filter(([, reg]) => reg.launchpad)
    .map(([appType, reg]) => ({ appType, ...reg }));
}
