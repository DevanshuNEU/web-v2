'use client';

import { AnimatePresence } from 'framer-motion';
import { useOSStore } from '@/store/osStore';
import Desktop from '@/components/os/Desktop';
import WindowManager from '@/components/os/WindowManager';
import BootSequence from '@/components/os/BootSequence';
import NotificationCenter from '@/components/os/NotificationCenter';
import { DesktopWidgets } from '@/components/widgets/DesktopWidgets';
import Spotlight from '@/components/os/Spotlight';
import AppSwitcher from '@/components/os/AppSwitcher';

/**
 * The macOS desktop: boot intro, desktop, windows and their overlays.
 *
 * Its own module so components/os/DesktopHome.tsx can load it on demand:
 * a phone never downloads the window manager, the boot intro or Spotlight.
 */
export default function DesktopShell() {
  const isBooted = useOSStore(state => state.isBooted);

  return (
    <>
      {/* The intro dissolves over the desktop once it has mounted */}
      <AnimatePresence>{!isBooted && <BootSequence key="boot" />}</AnimatePresence>

      {isBooted && (
        <Desktop
          overlays={
            <>
              <NotificationCenter />
              {/* Spotlight search: Cmd+K, /, the menu bar button or the right-click menu */}
              <Spotlight />
              {/* App switcher: Option+Tab / Option+Shift+Tab cycles open windows */}
              <AppSwitcher />
            </>
          }
        >
          {/* Stage Manager is gone: it covered the desktop icons and repeated
              the dock's running-app dots. The dock and Option+Tab cover it. */}
          <WindowManager />
          <DesktopWidgets />
        </Desktop>
      )}
    </>
  );
}
