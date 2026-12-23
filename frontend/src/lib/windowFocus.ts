/**
 * Keyboard focus for desktop windows.
 *
 * Opening a window moves focus into it, and closing or minimizing it hands
 * focus back to whatever opened it. WindowManager runs useWindowFocus once, so
 * every way of opening a window (dock, desktop icon, Spotlight, Launchpad, a
 * link inside another app) gets this without wiring of its own.
 */

import { useEffect, useRef } from 'react';
import { useOSStore } from '@/store/osStore';
import type { AppType } from '../../../shared/types';

/** Put this on UI that keeps focus while it opens windows (the quick tour bar). */
export const KEEP_FOCUS_ATTR = 'data-keep-focus';

const windowElement = (id: string) =>
  document.querySelector<HTMLElement>(`[data-window="${id}"]`);

/** "about-me-3" to "about-me" (ids are `${appType}-${counter}`, see osStore). */
const appTypeOf = (id: string) => id.replace(/-\d+$/, '');

const focusedElement = (): HTMLElement | null => {
  const el = document.activeElement;
  return el instanceof HTMLElement && el !== document.body ? el : null;
};

/** Whether the visitor's last input was a key press rather than a tap or click. */
let usingKeyboard = false;
if (typeof window !== 'undefined') {
  const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta'];
  window.addEventListener('keydown', (e) => { if (!MODIFIERS.includes(e.key)) usingKeyboard = true; }, true);
  window.addEventListener('pointerdown', () => { usingKeyboard = false; }, true);
}

/**
 * Focus a whole window or phone app. Browsers often draw a focus ring on
 * scripted focus even when nobody has touched the keyboard (the first-visit
 * window, a phone app after a tap), so only keyboard users get one.
 */
export function focusContainer(el: HTMLElement): void {
  if (!usingKeyboard) {
    el.setAttribute('data-no-focus-ring', '');
    el.addEventListener('blur', () => el.removeAttribute('data-no-focus-ring'), { once: true });
  }
  el.focus({ preventScroll: true });
}

/** Move focus to a window, unless something inside it already has it. */
export function focusWindowElement(id: string): boolean {
  const el = windowElement(id);
  if (!el) return false;
  if (el.contains(document.activeElement)) return true;
  focusContainer(el);
  return true;
}

/** Move focus to the window in front. False when no window is open. */
export function focusActiveWindow(): boolean {
  const { activeWindowId } = useOSStore.getState();
  return !!activeWindowId && focusWindowElement(activeWindowId);
}

/**
 * Open an app from a launcher. A window that is already in front causes no
 * store change for useWindowFocus to react to, so move focus here.
 */
export function openAppWindow(appType: AppType): void {
  const { windows, openWindow } = useOSStore.getState();
  const shown = windows.find((w) => w.appType === appType && w.isOpen && !w.isMinimized);
  openWindow(appType);
  if (shown) focusWindowElement(shown.id);
}

function canTakeFocus(el: HTMLElement | null | undefined): el is HTMLElement {
  return !!el && el.isConnected && !el.closest('[inert]');
}

export function useWindowFocus(visibleIds: string[], activeId: string | null): void {
  /** Window id to the element that had focus when it opened. */
  const launchers = useRef(new Map<string, HTMLElement>());
  const previous = useRef<{ ids: string[]; activeId: string | null } | null>(null);
  const key = visibleIds.join(',');

  // Note the opener as the window is added to the store. By the time the effect
  // below runs, an app that is already loaded may have focused its own input.
  useEffect(
    () =>
      useOSStore.subscribe((state, before) => {
        if (state.windows === before.windows) return;
        const shown = (list: typeof state.windows) => list.filter((w) => w.isOpen && !w.isMinimized).map((w) => w.id);
        const known = shown(before.windows);
        const focused = focusedElement();
        if (!focused) return;
        shown(state.windows).filter((id) => !known.includes(id)).forEach((id) => launchers.current.set(id, focused));
      }),
    []
  );

  useEffect(() => {
    const ids = key ? key.split(',') : [];
    const before = previous.current;
    previous.current = { ids, activeId };
    // First run: windows restored from the saved layout must not grab focus.
    if (!before) return;

    const opened = ids.filter((id) => !before.ids.includes(id));
    const gone = before.ids.filter((id) => !ids.includes(id));
    const focused = focusedElement();
    if (focused?.closest(`[${KEEP_FOCUS_ATTR}]`)) return;

    if (opened.length > 0) {
      const id = activeId && opened.includes(activeId) ? activeId : opened[opened.length - 1];
      if (focused && !windowElement(id)?.contains(focused)) launchers.current.set(id, focused);
      // A click on a link inside a window also re-activates that window, which
      // would leave the new one behind it.
      if (id !== activeId) useOSStore.getState().focusWindow(id);
      focusWindowElement(id);
      return;
    }

    if (gone.length > 0) {
      const id = gone[gone.length - 1];
      const launcher = launchers.current.get(id);
      gone.forEach((g) => launchers.current.delete(g));
      // A closing window stays in the DOM while it animates out, so focus may
      // still be inside it. Focus anywhere else is the visitor's: leave it.
      const closing = gone.map(windowElement);
      if (focused && !closing.some((el) => el?.contains(focused))) return;
      if (canTakeFocus(launcher) && !closing.some((el) => el?.contains(launcher))) {
        // Window commands should act on the window that has focus.
        const owner = launcher.closest<HTMLElement>('[data-window]')?.dataset.window;
        if (owner && owner !== activeId) useOSStore.getState().focusWindow(owner);
        launcher.focus({ preventScroll: true });
        return;
      }
      if (activeId && focusWindowElement(activeId)) return;
      const dock =
        document.querySelector<HTMLElement>(`[data-dock-app="${appTypeOf(id)}"]`) ??
        document.querySelector<HTMLElement>('[data-launchpad-button]');
      dock?.focus({ preventScroll: true });
      return;
    }

    if (activeId && activeId !== before.activeId) focusWindowElement(activeId);
  }, [key, activeId]);
}
