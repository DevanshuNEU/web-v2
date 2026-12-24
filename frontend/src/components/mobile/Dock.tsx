'use client';

import { getDockApps } from '@/lib/mobileAppRegistry';
import AppIcon from './AppIcon';
import { useIsMono } from '@/hooks/usePalette';
import type { AppType } from '../../../../shared/types';

interface DockProps {
  onOpen: (appType: AppType) => void;
}

/**
 * iOS-style dock. Sticky to the bottom of the home screen above the safe area.
 * 4 labeled app icons: these are the apps that matter most, so a first-time
 * visitor should not have to guess what a contact-card glyph opens. Glass over
 * the wallpaper (phone-glass, globals.css slice C); a plain frosted surface in mono.
 *
 * On a phone held sideways a full-width dock spread four icons across 800px,
 * so it shrinks to fit its icons and centers. That frees the bottom-right
 * corner, where Ask AI sits level with the dock (AssistantSheet).
 */
export default function Dock({ onOpen }: DockProps) {
  const apps = getDockApps();
  const mono = useIsMono();

  return (
    <div
      className={`mx-3 mb-3 rounded-[28px] px-3 pt-2.5 pb-2 flex items-start justify-around [@media(orientation:landscape)_and_(max-height:500px)]:mx-auto [@media(orientation:landscape)_and_(max-height:500px)]:w-fit [@media(orientation:landscape)_and_(max-height:500px)]:justify-center [@media(orientation:landscape)_and_(max-height:500px)]:gap-6 [@media(orientation:landscape)_and_(max-height:500px)]:px-5 ${
        mono ? 'border border-border bg-surface/70 backdrop-blur' : 'phone-glass'
      }`}
    >
      {apps.map((app) => (
        <AppIcon
          key={app.appType}
          appType={app.appType}
          onOpen={onOpen}
          label={app.label}
          labelOn="surface"
          size={54}
        />
      ))}
    </div>
  );
}
