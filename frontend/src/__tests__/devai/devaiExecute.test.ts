// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { useOSStore } from '@/store/osStore';
import { useHandoffStore } from '@/store/handoffStore';
import { runDevAction } from '@/lib/devaiExecute';
import { toAction, buildDevTools } from '@/lib/devaiActions';
import { buildConciergeSystem } from '@/lib/conciergeContext';
import { posts } from '@/data/posts';

function reset(width: number) {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });
  useOSStore.setState({ windows: [], activeWindowId: null, nextZIndex: 1000, windowCounter: 1 });
  useHandoffStore.setState({ pendingProject: null, pendingPath: null, pendingSandbox: null, pendingPost: null });
}

describe('runDevAction on the desktop', () => {
  beforeEach(() => reset(1440));

  it('opens Projects on the project and hands the project over', () => {
    runDevAction({ kind: 'open_project', key: 'overhear' }, 'desktop');
    expect(useOSStore.getState().windows.some((w) => w.appType === 'projects')).toBe(true);
    expect(useHandoffStore.getState().pendingProject).toBe('overhear');
    expect(useHandoffStore.getState().pendingSandbox).toBeNull();
  });

  it('marks the sandbox to scroll to for open_sandbox', () => {
    runDevAction({ kind: 'open_sandbox', key: 'callbudget' }, 'desktop');
    expect(useHandoffStore.getState().pendingSandbox).toBe('callbudget');
  });

  it('puts the new window beside the chat so the confirmation stays visible', () => {
    useOSStore.getState().openWindow('dev-ai');
    runDevAction({ kind: 'open_project', key: 'overhear' }, 'desktop');
    const { windows } = useOSStore.getState();
    const chat = windows.find((w) => w.appType === 'dev-ai')!;
    const projects = windows.find((w) => w.appType === 'projects')!;
    expect(projects.position.x + projects.size.width).toBeLessThanOrEqual(chat.position.x);
    expect(chat.position.x + chat.size.width).toBeLessThanOrEqual(1440);
  });

  it('leaves windows alone on a screen too narrow to sit them side by side', () => {
    reset(900);
    useOSStore.getState().openWindow('dev-ai');
    runDevAction({ kind: 'open_app', app: 'resume' }, 'desktop');
    const resume = useOSStore.getState().windows.find((w) => w.appType === 'resume')!;
    expect(resume.position.x).toBeGreaterThan(16);
  });
});

describe('DevAI and the Writing app', () => {
  beforeEach(() => reset(1440));

  it('opens a post in the Writing app through the post handoff, not the Browser', () => {
    const slug = posts[0].slug;
    runDevAction({ kind: 'open_post', slug }, 'desktop');
    const { windows } = useOSStore.getState();
    expect(windows.some((w) => w.appType === 'writing')).toBe(true);
    expect(windows.some((w) => w.appType === 'browser')).toBe(false);
    expect(useHandoffStore.getState().pendingPost).toBe(slug);
    expect(useHandoffStore.getState().pendingPath).toBeNull();
  });

  it('lets the model open the Writing app itself, and no tool lists the Browser', () => {
    expect(toAction('open_app', { app: 'writing' })).toEqual({ kind: 'open_app', app: 'writing' });
    expect(toAction('open_app', { app: 'browser' })).toBeNull();
    const openApp = buildDevTools().find((t) => t.name === 'open_app')!;
    expect(openApp.input_schema.properties.app.enum).toContain('writing');
  });

  it('grounds DevAI on every post, with its path', () => {
    const system = buildConciergeSystem();
    for (const p of posts) {
      expect(system).toContain(p.title);
      expect(system).toContain(`/writing/${p.slug}`);
    }
  });
});
