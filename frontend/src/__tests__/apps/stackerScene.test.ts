import { describe, it, expect } from 'vitest';
import { SLAB_H, START_W, WORLD_W, cameraTarget } from '@/components/apps/games/stacker/logic';
import {
  FALL_T, HOVER, darkWindows, daylight, fallOffset, groundRest, idleFrame, overFrame, playFrame, playScale,
  skyAt, windowSlots,
} from '@/components/apps/games/stacker/scene';

const PHONE = { w: 390, h: 700 };
const DESKTOP = { w: 680, h: 543 };

describe('camera', () => {
  // The scale sets how fast a floor crosses the screen, so it is part of what
  // makes new scores comparable with the ones already on the board.
  it('keeps the scale the board was scored at', () => {
    for (const { w, h } of [PHONE, DESKTOP, { w: 844, h: 260 }]) {
      expect(playScale(w, h)).toBe(Math.min(w / WORLD_W, h / (SLAB_H * 15)));
    }
  });

  it('starts on the ground, then follows the top floor as before', () => {
    const { w, h } = PHONE;
    const k = playScale(w, h);
    expect(playFrame(1, w, h).ground).toBeCloseTo(groundRest(h));
    expect(playFrame(30, w, h).ground).toBeCloseTo(h + cameraTarget(30, h / k) * k);
  });

  it('keeps the start screen ground above its panel', () => {
    expect(idleFrame(PHONE.w, PHONE.h, 460).ground).toBeLessThan(460);
  });

  it('fits the whole tower and its tree above the result, at any height', () => {
    for (const floors of [1, 12, 60, 400]) {
      for (const { w, h } of [PHONE, DESKTOP]) {
        const panelTop = h * 0.45;
        const { k, ground } = overFrame(floors + 1, w, h, panelTop);
        expect(ground).toBeLessThan(panelTop);
        expect(ground - ((floors + 1) * SLAB_H + 36) * k).toBeGreaterThanOrEqual(13.9);
        expect(k).toBeLessThanOrEqual(playScale(w, h));
      }
    }
  });
});

describe('time of day', () => {
  it('is dusk on the ground, night by floor 18 and dawn after 40', () => {
    expect(daylight(0)).toMatchObject({ dusk: 0, dawn: 0 });
    expect(daylight(18)).toMatchObject({ dusk: 1, dawn: 0, stars: 1 });
    expect(daylight(40).dawn).toBe(0);
    expect(daylight(46).dawn).toBeGreaterThan(0);
    expect(daylight(52)).toMatchObject({ dawn: 1, stars: 0, moon: 0 });
  });

  it('blends between the three skies without a jump', () => {
    for (const dark of [true, false]) {
      expect(skyAt(18, dark, false)).toEqual(skyAt(40, dark, false));
      expect(skyAt(0, dark, false)).not.toEqual(skyAt(18, dark, false));
      expect(skyAt(52, dark, false)).not.toEqual(skyAt(40, dark, false));
      expect(skyAt(90, dark, false)).toEqual(skyAt(52, dark, false));
    }
  });

  it('has grey skies under the mono palette', () => {
    expect(skyAt(0, true, true)).not.toEqual(skyAt(0, true, false));
  });
});

describe('windows', () => {
  it('fill a full floor evenly and stay inside it', () => {
    const x = (WORLD_W - START_W) / 2;
    const slots = windowSlots(x, START_W, WORLD_W / 2);
    expect(slots).toHaveLength(12);
    expect(slots[0] - x).toBeCloseTo(x + START_W - slots[slots.length - 1]);
    for (const w of [1, 9, 37.5, 120]) {
      for (const cx of windowSlots(71.3, w, WORLD_W / 2)) {
        expect(cx - 4).toBeGreaterThanOrEqual(71.3);
        expect(cx + 4).toBeLessThanOrEqual(71.3 + w);
      }
    }
  });

  it('leave more dark the worse the drop, but never a whole floor', () => {
    expect(darkWindows(12, 0)).toBe(0);
    expect(darkWindows(12, 0.02)).toBe(1);
    expect(darkWindows(12, 0.2)).toBe(6);
    expect(darkWindows(12, 0.95)).toBe(9);
    expect(darkWindows(2, 0.9)).toBe(1);
    expect(darkWindows(1, 0.9)).toBe(0);
  });
});

describe('the drop', () => {
  it('falls the hover gap and stops', () => {
    expect(fallOffset(0)).toBe(HOVER);
    expect(fallOffset(FALL_T / 2)).toBeGreaterThan(0);
    expect(fallOffset(FALL_T / 2)).toBeLessThan(HOVER);
    expect(fallOffset(FALL_T)).toBe(0);
    expect(fallOffset(10)).toBe(0);
  });
});
