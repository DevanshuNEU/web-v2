// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { useOSStore } from '@/store/osStore';
import { appRegistry } from '@/lib/appRegistry';
import { openAppWindow, KEEP_FOCUS_ATTR } from '@/lib/windowFocus';
import WindowManager from '@/components/os/WindowManager';
import type { AppType } from '../../../../shared/types';

const APPS: AppType[] = ['projects', 'resume'];
for (const app of APPS) {
  appRegistry[app].component = (() => <button>inside {app}</button>) as unknown as (typeof appRegistry)[AppType]['component'];
}

const os = () => useOSStore.getState();
const idOf = (app: AppType) => os().windows.find((w) => w.appType === app)!.id;
const inWindow = (app: AppType) =>
  document.querySelector(`[data-window="${idOf(app)}"]`)!.contains(document.activeElement);

function desktop() {
  render(
    <>
      <button onClick={() => openAppWindow('projects')}>launch projects</button>
      <button onClick={() => openAppWindow('resume')}>launch resume</button>
      <div {...{ [KEEP_FOCUS_ATTR]: '' }}><button>tour next</button></div>
      <button data-dock-app="projects">dock projects</button>
      <WindowManager />
    </>
  );
}

const launch = (name: string) => {
  const button = screen.getByText(name);
  button.focus();
  fireEvent.click(button);
  return button;
};

beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn((media: string) => ({
    matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
  })));
  useOSStore.setState({ windows: [], activeWindowId: null, nextZIndex: 1000, windowCounter: 1 });
});

describe('window focus', () => {
  it('moves into a window when it opens and back to its launcher when it closes', () => {
    desktop();
    const launcher = launch('launch projects');
    expect(inWindow('projects')).toBe(true);
    act(() => os().closeWindow(idOf('projects')));
    expect(document.activeElement).toBe(launcher);
  });

  it('goes back to the launcher on minimize', () => {
    desktop();
    const launcher = launch('launch projects');
    act(() => os().minimizeWindow(idOf('projects')));
    expect(document.activeElement).toBe(launcher);
  });

  it('moves into a window that is already in front when it is launched again', () => {
    desktop();
    launch('launch projects');
    launch('launch projects');
    expect(inWindow('projects')).toBe(true);
  });

  it('follows the active window when another one comes to the front', () => {
    desktop();
    launch('launch projects');
    launch('launch resume');
    expect(inWindow('resume')).toBe(true);
    act(() => os().focusWindow(idOf('projects')));
    expect(inWindow('projects')).toBe(true);
  });

  it('falls back to the dock icon when nothing launched the window', () => {
    desktop();
    act(() => os().openWindow('projects'));
    expect(inWindow('projects')).toBe(true);
    act(() => os().closeWindow(idOf('projects')));
    expect(document.activeElement).toBe(screen.getByText('dock projects'));
  });

  it('leaves focus alone when windows are restored on load', () => {
    os().openWindow('projects');
    desktop();
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves focus on UI that asks to keep it (the quick tour bar)', () => {
    desktop();
    const next = screen.getByText('tour next');
    next.focus();
    act(() => os().openWindow('projects'));
    expect(document.activeElement).toBe(next);
  });

  it('draws the focus ring around the window for keyboard users only', () => {
    desktop();
    const quiet = () => document.activeElement!.hasAttribute('data-no-focus-ring');
    fireEvent.pointerDown(document.body);
    launch('launch projects');
    expect(inWindow('projects')).toBe(true);
    expect(quiet()).toBe(true);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    launch('launch resume');
    expect(inWindow('resume')).toBe(true);
    expect(quiet()).toBe(false);
  });

  it('returns to the launcher even when the app focused its own input first', () => {
    const plain = appRegistry.projects.component;
    appRegistry.projects.component = (() => <input autoFocus aria-label="own input" />) as unknown as typeof plain;
    desktop();
    const launcher = launch('launch projects');
    expect(document.activeElement).toBe(screen.getByLabelText('own input'));
    act(() => os().closeWindow(idOf('projects')));
    expect(document.activeElement).toBe(launcher);
    appRegistry.projects.component = plain;
  });

  it('puts a window opened from inside another one in front, and hands back to it', () => {
    const plain = appRegistry.projects.component;
    appRegistry.projects.component = (() => (
      <button onClick={() => os().openWindow('resume')}>link to resume</button>
    )) as unknown as typeof plain;
    desktop();
    launch('launch projects');
    const link = launch('link to resume');
    expect(os().activeWindowId).toBe(idOf('resume'));
    expect(inWindow('resume')).toBe(true);
    act(() => os().minimizeWindow(idOf('resume')));
    expect(document.activeElement).toBe(link);
    expect(os().activeWindowId).toBe(idOf('projects'));
    appRegistry.projects.component = plain;
  });
});
