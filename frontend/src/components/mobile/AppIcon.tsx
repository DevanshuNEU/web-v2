'use client';

import React from 'react';
import type { AppType } from '../../../../shared/types';
import { getAppLabel } from '@/lib/appRegistry';
import AppTile from '@/components/shared/AppTile';
import { useHaptics } from '@/hooks/useHaptics';

interface AppIconProps {
  appType: AppType;
  onOpen: (appType: AppType) => void;
  /** Hide label (e.g. inside dock) */
  hideLabel?: boolean;
  size?: number;
  /** Override the default label from getAppLabel. Used for iOS-specific names. */
  label?: string;
  /**
   * What the label sits on. 'wallpaper' (default) takes the on-wall ink with
   * its halo, so cables crossing behind it never eat the letters; 'surface'
   * (the dock) uses the theme's text token.
   */
  labelOn?: 'wallpaper' | 'surface';
}

/**
 * iOS-style app icon: the shared app tile (components/shared/AppTile), label below.
 * Tap → open. (Long-press wiggle mode was removed: it did nothing and ate
 * the next tap.)
 */
export default function AppIcon({
  appType,
  onOpen,
  hideLabel = false,
  size = 60,
  label: labelOverride,
  labelOn = 'wallpaper',
}: AppIconProps) {
  const label = labelOverride ?? getAppLabel(appType).title;

  const haptics = useHaptics();

  const handleClick = () => {
    haptics('light');
    onOpen(appType);
  };

  // On the bare wallpaper: on-wall ink (light at dusk, dark in the morning)
  // with its halo (globals.css, slice C). On the dock: the text token.
  const labelInk = labelOn === 'surface' ? 'text-text' : 'text-on-wall on-wall-shadow';

  return (
    <button
      type="button"
      onClick={handleClick}
      className="flex min-w-[44px] flex-col items-center gap-1.5 rounded-2xl select-none"
      aria-label={label}
    >
      <AppTile appType={appType} size={size} />
      {!hideLabel && (
        <span
          data-app-label
          className={`text-ui font-medium max-w-[80px] text-center truncate ${labelInk}`}
        >
          {label}
        </span>
      )}
    </button>
  );
}
