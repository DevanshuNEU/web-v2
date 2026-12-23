'use client';

import React from 'react';
import { appRegistry } from '@/lib/appRegistry';
import { COLOR_GLYPH, COLOR_TILE, MONO_TILE, TILE_RADIUS } from '@/lib/appTile';
import { useIsMono } from '@/hooks/usePalette';
import type { AppType } from '../../../../shared/types';

interface AppTileProps {
  appType: AppType;
  size: number;
}

/**
 * The face of an app icon (see lib/appTile.ts). In color, the shared slate
 * tile with a two-tone Phosphor glyph: a warm white outline over an accent
 * back layer. In mono, a graphite tile with a white glyph.
 */
export default function AppTile({ appType, size }: AppTileProps) {
  const mono = useIsMono();
  const Glyph = appRegistry[appType].glyph;
  const tile = mono ? MONO_TILE : COLOR_TILE;

  return (
    <div
      data-app-tile={appType}
      data-tile-palette={mono ? 'mono' : 'color'}
      className="relative grid flex-shrink-0 place-items-center overflow-hidden"
      style={{
        width: size,
        height: size,
        borderRadius: TILE_RADIUS,
        background: tile.background,
        boxShadow: tile.boxShadow,
      }}
    >
      <Glyph
        aria-hidden
        size={Math.round(size * 0.56)}
        weight="duotone"
        color={mono ? '#fff' : undefined}
        className={mono ? undefined : 'glyph-two-tone'}
        style={
          mono
            ? undefined
            : ({ '--glyph-back': COLOR_GLYPH.back, '--glyph-front': COLOR_GLYPH.front } as React.CSSProperties)
        }
      />
    </div>
  );
}
