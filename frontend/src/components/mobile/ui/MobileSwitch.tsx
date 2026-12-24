'use client';

/**
 * MobileSwitch - iOS-style toggle.
 *
 * Pure CSS, no JS animation. Spec-accurate track (51x31, 27px handle)
 * inside a 51x44 button.
 * Stateless: parent owns the `on` value and reacts to `onChange`.
 *
 * Uses native button semantics + role="switch" + aria-checked so screen
 * readers announce state correctly and keyboards can toggle via Space.
 */

import React from 'react';
import { useIsMono } from '@/hooks/usePalette';

export interface MobileSwitchProps {
  on: boolean;
  onChange?: (on: boolean) => void;
  disabled?: boolean;
  /** Accessible label - required if there's no visible label nearby. */
  label?: string;
  className?: string;
}

export default function MobileSwitch({
  on,
  onChange,
  disabled = false,
  label,
  className = '',
}: MobileSwitchProps) {
  const mono = useIsMono();
  // The "on" fill is the one accent (its fill token, so a visitor's own accent
  // follows); in mono it collapses to the ink, so the state reads from the
  // handle position, not hue.
  const onFill = mono ? 'bg-text' : 'bg-accent-fill';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!on)}
      // The button is the 44px touch target; the 51x31 iOS track is drawn
      // inside it, so a measured hit box and the tap area agree.
      className={`group relative inline-flex h-11 w-[51px] flex-shrink-0 items-center rounded-full focus:outline-none disabled:opacity-50 ${className}`}
    >
      <span
        aria-hidden
        className={`relative block h-[31px] w-[51px] rounded-full transition-colors duration-fast ease-out group-focus-visible:ring-2 group-focus-visible:ring-accent/40 ${
          on ? onFill : 'bg-text/15'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-[27px] w-[27px] rounded-full bg-surface shadow-[var(--shadow-sm)] transition-transform duration-base ease-out ${
            on ? 'translate-x-[20px]' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}
