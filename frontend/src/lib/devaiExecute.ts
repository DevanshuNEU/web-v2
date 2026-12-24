/**
 * Run a validated DevAction in the browser, through the same handoffs
 * Spotlight uses (handoffStore + the window manager), so DevAI never invents
 * its own way into an app.
 *
 * Desktop opens windows beside the chat. The phone shows one app at a time,
 * which would cover the answer, so there an action only runs when the visitor
 * taps it (ChatPanel decides; this module just performs it).
 */

import { useOSStore } from '@/store/osStore';
import { useMobileStore } from '@/store/mobileStore';
import { useHandoffStore } from '@/store/handoffStore';
import { openAppWindow } from '@/lib/windowFocus';
import type { DevAction } from '@/lib/devaiActions';
import type { AppType } from '../../../shared/types';

const GAP = 16;
const MIN_BESIDE = 520;

/**
 * A window DevAI opens lands on top of the chat by default, which hides the
 * line that says what just happened. When the two overlap and the screen is
 * wide enough, the chat moves to the right edge and the new window takes the
 * space on its left. A window the visitor already placed clear of the chat is
 * left alone.
 */
function arrangeBesideChat(): void {
  if (typeof window === 'undefined') return;
  const { windows, activeWindowId, setWindowBounds } = useOSStore.getState();
  const chat = windows.find((w) => w.appType === 'dev-ai' && w.isOpen && !w.isMinimized);
  const target = windows.find((w) => w.id === activeWindowId);
  if (!chat || !target || target.id === chat.id || target.isMaximized) return;

  const overlaps =
    target.position.x < chat.position.x + chat.size.width &&
    chat.position.x < target.position.x + target.size.width &&
    target.position.y < chat.position.y + chat.size.height &&
    chat.position.y < target.position.y + target.size.height;
  if (!overlaps) return;

  const chatX = window.innerWidth - chat.size.width - GAP;
  const room = chatX - GAP * 2;
  if (room < MIN_BESIDE) return;

  setWindowBounds(chat.id, { x: chatX, y: chat.position.y, width: chat.size.width, height: chat.size.height });
  setWindowBounds(target.id, {
    x: GAP,
    y: target.position.y,
    width: Math.min(target.size.width, room),
    height: target.size.height,
  });
}

export function runDevAction(action: DevAction, variant: 'desktop' | 'mobile'): void {
  runAction(action, variant);
  if (variant === 'desktop') arrangeBesideChat();
}

function runAction(action: DevAction, variant: 'desktop' | 'mobile'): void {
  // Desktop goes through openAppWindow, the same call Spotlight and the dock
  // use: it opens the window, or moves focus into one that is already in front.
  const open = (app: AppType) => {
    if (variant === 'mobile') useMobileStore.getState().openApp(app);
    else openAppWindow(app);
  };
  const handoff = useHandoffStore.getState();

  switch (action.kind) {
    case 'open_app':
      open(action.app);
      break;
    case 'open_project':
      handoff.setPendingSandbox(null);
      handoff.setPendingProject(action.key);
      open('projects');
      break;
    case 'open_sandbox':
      handoff.setPendingSandbox(action.key);
      handoff.setPendingProject(action.key);
      open('projects');
      break;
    case 'open_post':
      // The Writing app reads the requested post from the handoff, on desktop
      // and on the phone, the same way Spotlight opens one.
      handoff.setPendingPost(action.slug);
      open('writing');
      break;
  }
}
