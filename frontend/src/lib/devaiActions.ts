/**
 * DevAI actions: the closed set of things the AI may do to the OS.
 *
 * Pure module, shared by the API route (tool definitions, stream framing) and
 * the browser (validation, labels, parsing). The model proposes a tool call;
 * the browser checks it against the allowlists here and only then acts. Every
 * action only opens or focuses something on this site. There is deliberately
 * no tool that sends email, submits a form or leaves the site: Contact opens
 * with an empty form and the visitor sends it.
 *
 * Wire format: the route streams plain text. A tool call arrives as one frame
 * `RS <json> RS` (RS = U+001E, the ASCII record separator), which the model's
 * text can never contain because the route strips it. createActionStreamParser
 * splits a stream back into text and actions, even when a frame is cut across
 * network chunks.
 */

import type { AppType } from '../../../shared/types';
import { projectMeta } from '@/data/projectMeta';
import { posts } from '@/data/posts';

/** Apps DevAI may open. Settings, Analytics, Browser and DevAI itself are left out. */
export const OPENABLE_APPS = [
  'about-me',
  'projects',
  'writing',
  'resume',
  'contact',
  'skills-dashboard',
  'github-activity',
  'terminal',
  'games',
  'help',
  'changelog',
] as const satisfies readonly AppType[];
export type OpenableApp = (typeof OPENABLE_APPS)[number];

/** Visitor-facing names, matching the app titles in the OS. */
export const APP_NAMES: Record<OpenableApp, string> = {
  'about-me': 'About Me',
  projects: 'Projects',
  writing: 'Writing',
  resume: 'Resume',
  contact: 'Contact',
  'skills-dashboard': 'Skills',
  'github-activity': 'GitHub Activity',
  terminal: 'Terminal',
  games: 'Arcade',
  help: 'Help',
  changelog: 'Changelog',
};

/** projectMeta keys that ship a live sandbox. */
export const SANDBOX_PROJECTS = ['opencodeintel', 'overhear', 'callbudget'] as const;
export type SandboxProject = (typeof SANDBOX_PROJECTS)[number];

/** Project URL slugs, in display order. The model names projects by slug. */
export const PROJECT_SLUGS: string[] = Object.values(projectMeta).map((p) => p.slug);
export const POST_SLUGS: string[] = posts.map((p) => p.slug);

export type DevAction =
  | { kind: 'open_app'; app: OpenableApp }
  | { kind: 'open_project'; key: string }
  | { kind: 'open_sandbox'; key: SandboxProject }
  | { kind: 'open_post'; slug: string };

/** At most this many actions run per reply; extra calls are dropped. */
export const MAX_ACTIONS_PER_REPLY = 2;

function keyForSlug(slug: string): string | null {
  return Object.keys(projectMeta).find((k) => projectMeta[k].slug === slug) ?? null;
}

/**
 * Turn a raw tool call (name + model-written input) into a DevAction, or null
 * when anything is off: unknown tool, unknown target, extra junk. Never throws.
 */
export function toAction(name: unknown, input: unknown): DevAction | null {
  if (typeof name !== 'string' || !input || typeof input !== 'object') return null;
  const args = input as Record<string, unknown>;
  switch (name) {
    case 'open_app': {
      const app = args.app;
      return typeof app === 'string' && (OPENABLE_APPS as readonly string[]).includes(app)
        ? { kind: 'open_app', app: app as OpenableApp }
        : null;
    }
    case 'open_project': {
      const key = typeof args.project === 'string' ? keyForSlug(args.project) : null;
      return key ? { kind: 'open_project', key } : null;
    }
    case 'open_sandbox': {
      const key = typeof args.project === 'string' ? keyForSlug(args.project) : null;
      return key && (SANDBOX_PROJECTS as readonly string[]).includes(key)
        ? { kind: 'open_sandbox', key: key as SandboxProject }
        : null;
    }
    case 'open_post': {
      const slug = args.post;
      return typeof slug === 'string' && POST_SLUGS.includes(slug) ? { kind: 'open_post', slug } : null;
    }
    default:
      return null;
  }
}

/** Same action twice in one reply is one action. */
export function actionId(a: DevAction): string {
  switch (a.kind) {
    case 'open_app': return `app:${a.app}`;
    case 'open_project': return `project:${a.key}`;
    case 'open_sandbox': return `sandbox:${a.key}`;
    case 'open_post': return `post:${a.slug}`;
  }
}

/** What the confirmation row says, before and after the action runs. */
export function describeAction(a: DevAction): { todo: string; done: string } {
  switch (a.kind) {
    case 'open_app': {
      const name = APP_NAMES[a.app];
      return { todo: `Open ${name}`, done: `Opened ${name}` };
    }
    case 'open_project': {
      const name = projectMeta[a.key]?.displayName ?? a.key;
      return { todo: `Open ${name}`, done: `Opened ${name} in Projects` };
    }
    case 'open_sandbox': {
      const name = projectMeta[a.key]?.displayName ?? a.key;
      return { todo: `Try the ${name} sandbox`, done: `Opened the ${name} sandbox` };
    }
    case 'open_post': {
      const post = posts.find((p) => p.slug === a.slug);
      const title = post?.card.title ?? a.slug;
      return { todo: `Read “${title}”`, done: `Opened “${title}”` };
    }
  }
}

// ---------------------------------------------------------------------------
// Tool definitions (server). Built from site data in a fixed order, so the
// serialized tools are byte-stable and stay inside the cached prompt prefix.
// ---------------------------------------------------------------------------

export interface DevToolDefinition {
  name: 'open_app' | 'open_project' | 'open_sandbox' | 'open_post';
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, { type: 'string'; enum: string[]; description: string }>;
    required: string[];
    additionalProperties: false;
  };
}

export function buildDevTools(): DevToolDefinition[] {
  const projectList = Object.values(projectMeta).map((p) => `${p.slug} (${p.displayName})`).join(', ');
  const sandboxSlugs = SANDBOX_PROJECTS.map((k) => projectMeta[k].slug);
  const postList = posts.map((p) => `${p.slug}: ${p.title}`).join(' | ');
  return [
    {
      name: 'open_project',
      description: `Open the Projects window on one project so the visitor sees its results and write-up. Projects: ${projectList}.`,
      input_schema: {
        type: 'object',
        properties: { project: { type: 'string', enum: PROJECT_SLUGS, description: 'Project slug' } },
        required: ['project'],
        additionalProperties: false,
      },
    },
    {
      name: 'open_sandbox',
      description:
        'Open a project and jump to its live sandbox, which replays real pre-computed eval results. Use when the visitor wants to try, test or see a project working.',
      input_schema: {
        type: 'object',
        properties: { project: { type: 'string', enum: sandboxSlugs, description: 'Project slug' } },
        required: ['project'],
        additionalProperties: false,
      },
    },
    {
      name: 'open_post',
      description: `Open one of Devanshu's technical write-ups in the Writing app. Posts: ${postList}.`,
      input_schema: {
        type: 'object',
        properties: { post: { type: 'string', enum: POST_SLUGS, description: 'Post slug' } },
        required: ['post'],
        additionalProperties: false,
      },
    },
    {
      name: 'open_app',
      description:
        'Open an app window. contact opens an empty message form; it never sends anything, the visitor does.',
      input_schema: {
        type: 'object',
        properties: { app: { type: 'string', enum: [...OPENABLE_APPS], description: 'App id' } },
        required: ['app'],
        additionalProperties: false,
      },
    },
  ];
}

/** Rules appended to the system prompt when tools are on. */
export const DEVAI_TOOL_RULES = `Opening things on my OS:
- You can open windows on this site with tools: open_project, open_sandbox, open_post and open_app. Use one when the visitor asks to see, show, open, try or read something, or when one window clearly answers the question. Do not open things they did not ask about.
- Opening a window does not change who you are. Same voice, same rules as above: first person as me, lead with the substance, 2 to 3 sentences, plain prose, no em dashes.
- Write the answer first, then call the tool. Say what they are about to look at and why it matters, the way I would, with the number and its denominator. Never narrate the tool ("I have opened", "Opening that for you", "Sure", "Certainly"). The screen already confirms each action.
- At most two tools per reply. Never say something is open unless you called the tool for it.
- You cannot send email, submit forms or leave the site. If they want to reach me, open Contact and tell them the message goes out when they hit send.

Examples:
Q: show me overhear
A: Overhear grades every call a voice agent takes. Code checks the call log, an LLM judge checks what the agent said, and on 39 mostly synthetic calls it caught 23 of 23 planted failures. (then call open_project with overhear)

Q: can I try your code search?
A: Yes. Pick one of my 21 Zustand queries and see what came back first, misses included. My 94% average Hit@1 is from a bigger eval of my own, 665 queries mostly built from function names. (then call open_sandbox with opencodeintel)

Q: I want to hire you
A: Contact is the fastest way. It's a short form, and nothing goes out until you hit send. (then call open_app with contact)`;

// ---------------------------------------------------------------------------
// Stream framing
// ---------------------------------------------------------------------------

export const ACTION_MARK = '\u001E';

/** Server side: one tool call as a frame. */
export function encodeActionFrame(name: string, input: unknown): string {
  return `${ACTION_MARK}${JSON.stringify({ name, input })}${ACTION_MARK}`;
}

/** Remove the frame marker from model text so text can never fake a frame. */
export function stripMarks(text: string): string {
  return text.split(ACTION_MARK).join('');
}

export interface ParsedChunk {
  text: string;
  actions: DevAction[];
}

/**
 * Client side: feed decoded chunks in order; get text to show and validated
 * actions. Holds a partial frame until its closing mark arrives. Invalid or
 * duplicate actions, and any past MAX_ACTIONS_PER_REPLY, are dropped.
 */
export function createActionStreamParser() {
  let inFrame = false;
  let frame = '';
  const seen = new Set<string>();

  return function feed(chunk: string): ParsedChunk {
    let text = '';
    const actions: DevAction[] = [];
    for (const ch of chunk) {
      if (ch === ACTION_MARK) {
        if (inFrame) {
          try {
            const raw = JSON.parse(frame) as { name?: unknown; input?: unknown };
            const action = toAction(raw.name, raw.input);
            if (action && seen.size < MAX_ACTIONS_PER_REPLY && !seen.has(actionId(action))) {
              seen.add(actionId(action));
              actions.push(action);
            }
          } catch {
            // A malformed frame is dropped, never shown as text.
          }
          frame = '';
        }
        inFrame = !inFrame;
      } else if (inFrame) {
        frame += ch;
      } else {
        text += ch;
      }
    }
    return { text, actions };
  };
}

// ---------------------------------------------------------------------------
// Offline fallback: when the AI is not configured, a plain "show me X" still
// works. Deterministic keyword match over the same allowlists; no model.
// ---------------------------------------------------------------------------

const VERB = /\b(open|show|see|view|take me to|go to|pull up|bring up|launch|try|run|play|read)\b/i;
const SANDBOX_WORDS = /\b(try|run|test|sandbox|demo|play with)\b/i;

const APP_WORDS: Array<[RegExp, OpenableApp]> = [
  [/\bresume|cv\b/i, 'resume'],
  [/\bcontact|email|reach\b/i, 'contact'],
  [/\babout( me)?\b/i, 'about-me'],
  [/\bskills?\b/i, 'skills-dashboard'],
  [/\bgithub\b/i, 'github-activity'],
  [/\bterminal\b/i, 'terminal'],
  [/\barcade|games?\b|light the bridge/i, 'games'],
  [/\bchangelog\b/i, 'changelog'],
  [/\bwriting|blog|posts?|essays?\b/i, 'writing'],
  [/\bprojects\b/i, 'projects'],
];

export function matchLocalIntent(question: string): DevAction | null {
  const q = question.trim();
  if (!VERB.test(q)) return null;
  const lower = q.toLowerCase();

  for (const [key, meta] of Object.entries(projectMeta)) {
    const names = [meta.displayName.toLowerCase(), meta.slug.replace(/-/g, ' ')];
    if (names.some((n) => lower.includes(n))) {
      if (SANDBOX_WORDS.test(q) && (SANDBOX_PROJECTS as readonly string[]).includes(key)) {
        return { kind: 'open_sandbox', key: key as SandboxProject };
      }
      return { kind: 'open_project', key };
    }
  }
  for (const post of posts) {
    if (lower.includes(post.card.title.toLowerCase())) return { kind: 'open_post', slug: post.slug };
  }
  for (const [re, app] of APP_WORDS) {
    if (re.test(q)) return { kind: 'open_app', app };
  }
  return null;
}
