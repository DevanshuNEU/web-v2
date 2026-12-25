'use client';

import { useTheme } from '@/store/themeStore';
import { sceneColors } from './palette';

/**
 * The scene colors for the current theme and palette. `key` changes when they
 * do: put it in a canvas cache key so static layers repaint.
 */
export function useSceneColors() {
  const { mode, palette } = useTheme();
  return { colors: sceneColors(mode, palette === 'mono'), mono: palette === 'mono', key: `${mode}/${palette}` };
}
