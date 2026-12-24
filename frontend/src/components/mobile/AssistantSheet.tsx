'use client';

/**
 * AssistantSheet: the mobile assistant launcher on the home screen.
 *
 * A labeled "Ask AI" pill pinned bottom-right, just above the dock (level
 * with it on a phone held sideways). Tapping opens the full-screen DevAI chat
 * app. It calls openApp directly rather than openAssistant(), because
 * openAssistant picks the desktop window for anything 768px or wider, and a
 * phone held sideways (844 wide) keeps this shell.
 *
 * It only shows on the home pages. Inside an app there is no dock, and a
 * floating button there covered body text, links and form fields, so apps get
 * an Ask button in their nav bar instead (AppView). It also hides on the App
 * Library page, whose search field already offers "Ask", and while locked.
 *
 * Neutral ink on the phone glass (no accent).
 */

import { MessageSquare } from 'lucide-react';
import { useMobileStore } from '@/store/mobileStore';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import { HOME_PAGES } from '@/lib/mobileAppRegistry';
import { whenAppReady } from '@/lib/appRegistry';

// The chat is the DevAI app, which appRegistry already loads with React.lazy,
// so nothing here pulls the chat UI into the first download. Pressing or
// focusing the pill starts that download, so the app is usually ready by the
// time the tap lands.
const preloadChat = () => void whenAppReady('dev-ai', 0, 0);

export default function AssistantSheet() {
  const locked = useMobileStore((s) => s.locked);
  const spotlightOpen = useMobileStore((s) => s.spotlightOpen);
  const openAppType = useMobileStore((s) => s.openAppType);
  const currentPage = useMobileStore((s) => s.currentPage);
  const open = useAssistantUiStore((s) => s.open);
  const openApp = useMobileStore((s) => s.openApp);

  const onLibrary = currentPage >= HOME_PAGES.length;
  if (locked || open || spotlightOpen || openAppType !== null || onLibrary) return null;

  return (
    <button
      type="button"
      onPointerDown={preloadChat}
      onFocus={preloadChat}
      onClick={() => openApp('dev-ai')}
      aria-label="Ask AI about Devanshu"
      data-ask-pill
      // Portrait: 117px is the dock (about 105px with its margin) plus 12px,
      // so the pill floats just above it. Held sideways the dock is compact
      // and centered, so the pill sits level with it in the free bottom-right
      // corner: 12px dock margin plus half of (96px dock less 44px pill) is
      // 38px. Plain CSS, so the server and the first client render match.
      className="fixed z-[60] right-4 bottom-[calc(env(safe-area-inset-bottom)+117px)]
                 [@media(orientation:landscape)_and_(max-height:500px)]:right-[calc(env(safe-area-inset-right)+16px)]
                 [@media(orientation:landscape)_and_(max-height:500px)]:bottom-[calc(env(safe-area-inset-bottom)+38px)]
                 flex h-11 items-center gap-2 rounded-full
                 phone-glass px-4 text-body font-medium text-text
                 active:scale-95 transition-transform"
    >
      <MessageSquare size={18} strokeWidth={2} aria-hidden />
      Ask AI
    </button>
  );
}
