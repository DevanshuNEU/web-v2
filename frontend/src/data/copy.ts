/**
 * devOS interface copy: app names, window titles and the 404 page.
 *
 * Chrome text is plain and specific: say what a thing is or does. Humor
 * belongs in the terminal and the games, where a visitor goes looking for it.
 * Window titles carry no ".app" or file extension, like macOS.
 * Rules: sentence case, no em or en dashes, no exclamation marks.
 */

// ---------------------------------------------------------------------------
// App Labels
// ---------------------------------------------------------------------------

export const appLabels: Record<string, { title: string; windowTitle: string; description: string }> = {
  'about-me': {
    title: 'About Me',
    windowTitle: 'About Me',
    description: 'Who I am and what I build',
  },
  'projects': {
    title: 'Projects',
    windowTitle: 'Projects',
    description: 'Things I shipped',
  },
  'writing': {
    title: 'Writing',
    windowTitle: 'Writing',
    description: 'Posts on what I built and what I measured',
  },
  'skills-dashboard': {
    title: 'Skills',
    windowTitle: 'Skills',
    description: 'The tools I use and the work behind each one',
  },
  'analytics': {
    title: 'Analytics',
    windowTitle: 'Analytics',
    description: 'Live visitor stats for this site',
  },
  'contact': {
    title: 'Contact',
    windowTitle: 'Contact',
    description: 'Send me a message',
  },
  'terminal': {
    title: 'Terminal',
    windowTitle: 'Terminal',
    description: 'Explore the site from a shell',
  },
  'games': {
    title: 'Arcade',
    windowTitle: 'Arcade',
    description: 'Small games built for this site',
  },
  'display-options': {
    title: 'Preferences',
    windowTitle: 'Preferences',
    description: 'Theme, accent and wallpaper',
  },
  'resume': {
    title: 'Resume',
    windowTitle: 'Resume',
    description: 'My resume, with a PDF download',
  },
  'changelog': {
    title: 'Changelog',
    windowTitle: 'Changelog',
    description: 'What changed and when',
  },
  'github-activity': {
    title: 'Activity',
    windowTitle: 'Activity',
    description: 'Live commits, contributions and current streak',
  },
  'browser': {
    title: 'Browser',
    windowTitle: 'Browser',
    description: 'Live versions of my projects',
  },
  'help': {
    title: 'Help',
    windowTitle: 'Help',
    description: 'A tour of the site and its shortcuts',
  },
  'dev-ai': {
    title: 'DevAI',
    windowTitle: 'DevAI',
    description: 'Ask questions about my work',
  },
};

// ---------------------------------------------------------------------------
// 404 Copy
// ---------------------------------------------------------------------------

export const bsodCopy = {
  title: "This page doesn't exist.",
  errorCode: '404',
  description: 'The link may be old. Everything is still on the desktop.',
  buttonText: 'Go to the desktop',
};
