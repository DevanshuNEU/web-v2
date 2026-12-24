'use client';

/**
 * Desktop right-click menu: search, the four apps people open most, and the
 * wallpaper settings. Sentence-case sans labels, a filled highlight row in the
 * text ink, the opaque window material. Origin-aware (Radix anchors the scale
 * to the cursor). Colours flip with the theme via semantic tokens.
 */

import React, { useRef } from 'react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { useOSStore } from '@/store/osStore';
import { useSpotlightStore } from '@/store/spotlightStore';
import type { AppType } from '../../../../shared/types';
import { focusActiveWindow } from '@/lib/windowFocus';

const ITEMS: { app: AppType; label: string }[] = [
  { app: 'about-me', label: 'Open About Me' },
  { app: 'projects', label: 'Open Projects' },
  { app: 'resume', label: 'Open Resume' },
  { app: 'terminal', label: 'Open Terminal' },
];

interface DesktopContextMenuProps {
  children: React.ReactNode;
}

// The size lives on the menu, not the items: tailwind-merge reads text-ui and
// text-text as the same (color) group and would keep only one of them. Rows
// grow to 44px on touch, where a long press opens this menu.
const ITEM_CLASS =
  'relative flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-1.5 touch:min-h-11 ' +
  'text-text outline-none transition-colors duration-150 ' +
  'focus:bg-text/[0.08] focus:text-text data-[highlighted]:bg-text/[0.08]';

export function DesktopContextMenu({ children }: DesktopContextMenuProps) {
  const openedApp = useRef(false);
  const openWindow = (app: AppType) => {
    openedApp.current = true;
    useOSStore.getState().openWindow(app);
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>

      <ContextMenuContent
        // The menu traps focus until it closes, so it takes focus back from a
        // window one of its items just opened. Hand it over once the menu is gone.
        onCloseAutoFocus={(e) => {
          if (openedApp.current && focusActiveWindow()) e.preventDefault();
          openedApp.current = false;
        }}
        className="w-64 rounded-[10px] border-0 bg-window p-1.5 font-sans text-ui shadow-window
                   duration-fast ease-out"
      >
        <ContextMenuItem onClick={() => useSpotlightStore.getState().open()} className={ITEM_CLASS}>
          <span className="flex-1">Search devOS</span>
          <kbd className="font-sans text-caption text-text-secondary">⌘K</kbd>
        </ContextMenuItem>

        <ContextMenuSeparator className="mx-2.5 my-1 bg-border" />

        {ITEMS.map(({ app, label }) => (
          <ContextMenuItem key={app} onClick={() => openWindow(app)} className={ITEM_CLASS}>
            <span>{label}</span>
          </ContextMenuItem>
        ))}

        <ContextMenuSeparator className="mx-2.5 my-1 bg-border" />

        <ContextMenuItem onClick={() => openWindow('display-options')} className={ITEM_CLASS}>
          <span>Change wallpaper and theme</span>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
