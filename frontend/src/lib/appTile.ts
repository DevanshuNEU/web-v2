/**
 * App tile system: the face every app icon wears, in both palettes.
 *
 * Color palette: one tile, one ink, one accent. Every app sits on the same
 * slate tile (a vertical gradient between --tile-top and --tile-bottom) with
 * a two-tone Phosphor glyph: the outline is warm white (--tile-glyph) and the
 * duotone back layer takes the accent fill, so a custom accent from
 * Preferences recolors every icon. The tokens live in globals.css, per theme.
 *
 * Mono palette: one graphite tile with a white glyph.
 *
 * CSS values live here as inline styles so gradients and shadows can never be
 * purged by Tailwind's JIT scanner.
 */

/** Corner radius as a share of the tile's side, so every size nests the same way. */
export const TILE_RADIUS = '26%';

/** The color palette's tile: slate gradient, lit top edge, hairline, shade-tinted drop. */
export const COLOR_TILE = {
  background: 'linear-gradient(180deg, rgb(var(--tile-top)) 0%, rgb(var(--tile-bottom)) 100%)',
  boxShadow: [
    'inset 0 0.5px 0 rgb(255 255 255 / 0.28)',
    '0 0 0 0.5px rgb(0 0 0 / 0.28)',
    '0 4px 10px -3px rgb(var(--shade) / 0.5)',
  ].join(', '),
} as const;

/** The color palette's glyph inks: warm white outline, accent back layer. */
export const COLOR_GLYPH = {
  front: 'rgb(var(--tile-glyph))',
  back: 'rgb(var(--color-accent-fill))',
} as const;

/** The mono palette's tile: near-flat graphite, hairline, restrained shadow. */
export const MONO_TILE = {
  background: 'linear-gradient(180deg, #2a2a2e 0%, #1c1c1f 100%)',
  boxShadow: [
    'inset 0 0.5px 0 rgb(255 255 255 / 0.16)',
    '0 0 0 0.5px rgb(0 0 0 / 0.28)',
    '0 4px 10px -3px rgb(0 0 0 / 0.4)',
  ].join(', '),
} as const;
