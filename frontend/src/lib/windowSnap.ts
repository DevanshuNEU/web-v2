/**
 * Window edge-snapping geometry.
 *
 * Pure function so the snap targets can be unit-tested without a DOM. All
 * values are viewport coordinates, matching how windows are positioned
 * (maximize uses top: 28 and full 100vh). The usable band sits between the
 * 28px menu bar and the dock. DOCK_H is the dock's full footprint measured
 * from the viewport bottom (Taskbar.tsx: bottom-2 offset 8 + border 1 +
 * pt-2 8 + 48px icons + pb-2 8 + border 1 = 74), so maximized and snapped
 * windows end exactly at the dock's top edge.
 */

export type SnapBounds = { x: number; y: number; width: number; height: number };

export const MENUBAR_H = 28;
export const DOCK_H = 74;
export const SNAP_EDGE = 26; // px proximity to a screen edge that triggers a snap
export const SNAP_TOP_EDGE = 4; // thinner zone below the menu bar for the top (fill) snap

/**
 * Given the pointer position and viewport size, return the region the window
 * should snap to, or null when the pointer isn't near an edge.
 *
 * The top zone is thin (SNAP_TOP_EDGE) because a window parked against the
 * menu bar has its titlebar inside a full SNAP_EDGE zone, so grabbing it
 * would snap to fill straight away. Left, right and bottom keep SNAP_EDGE.
 * `top` is the menu bar's height right now (44px on touch, lib/windowGeometry.ts
 * menuBarHeight()), so a snapped window starts below it.
 */
export function computeSnap(
  px: number,
  py: number,
  vw: number,
  vh: number,
  top: number = MENUBAR_H
): SnapBounds | null {
  const bottom = vh - DOCK_H;
  const usableH = bottom - top;
  const halfW = Math.round(vw / 2);
  const halfH = Math.round(usableH / 2);

  const nearLeft = px <= SNAP_EDGE;
  const nearRight = px >= vw - SNAP_EDGE;
  const nearTop = py <= top + SNAP_TOP_EDGE;
  const nearBottom = py >= bottom - SNAP_EDGE;

  if (nearLeft && nearTop) return { x: 0, y: top, width: halfW, height: halfH };
  if (nearRight && nearTop) return { x: vw - halfW, y: top, width: halfW, height: halfH };
  if (nearLeft && nearBottom) return { x: 0, y: top + halfH, width: halfW, height: halfH };
  if (nearRight && nearBottom) return { x: vw - halfW, y: top + halfH, width: halfW, height: halfH };
  if (nearTop) return { x: 0, y: top, width: vw, height: usableH }; // fill
  if (nearLeft) return { x: 0, y: top, width: halfW, height: usableH };
  if (nearRight) return { x: vw - halfW, y: top, width: halfW, height: usableH };
  return null;
}

/** Value equality for snap previews, so state only updates when the zone changes. */
export function sameSnap(a: SnapBounds | null, b: SnapBounds | null): boolean {
  if (a === null || b === null) return a === b;
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}
