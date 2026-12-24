// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  accuracy, BEST_KEY, finalWpm, ghostProgress, keyCount, liveWpm, newRun, pauseRun, elapsed,
  pressKey, readBest, readGhost, saveRun, type Run,
} from '@/components/apps/games/bridge/run';
import { LINES } from '@/components/apps/games/bridge/snippets';
import { opinions } from '@/data/aboutMe';
import { typedChar } from '@/components/apps/games/scene/CodePanel';
import { bridgeGeometry, deckPosition } from '@/components/apps/games/scene/bridge';

/** Type a text correctly, one key every `step` ms. */
function typeAll(text: string, step = 100) {
  let run: Run = newRun(text);
  let now = 1000;
  while (!run.done) {
    run = pressKey(run, run.text[run.pos], now).run;
    now += step;
  }
  return run;
}

beforeEach(() => localStorage.clear());

describe('a run across the bridge', () => {
  it('moves only on the right key and counts the wrong ones', () => {
    let run = newRun('ab');
    const wrong = pressKey(run, 'x', 0);
    expect(wrong.result).toBe('miss');
    expect(wrong.run.pos).toBe(0);
    run = pressKey(wrong.run, 'a', 10).run;
    expect(run.pos).toBe(1);
    const last = pressKey(run, 'b', 20);
    expect(last.result).toBe('finish');
    expect(pressKey(last.run, 'b', 30).result).toBe('ignored');
    expect(accuracy(last.run.keys, last.run.misses)).toBe(66);
  });

  it('types indentation by itself, so it is not counted as keys', () => {
    const run = typeAll('a(\n    b\n  )');
    expect(run.keys).toBe(keyCount('a(\n    b\n  )'));
    expect(run.keys).toBe(6);
  });

  it('leaves pauses out of the time', () => {
    let run = pressKey(newRun('abc'), 'a', 1000).run;
    run = pauseRun(run, 2000);
    expect(elapsed(run, 60_000)).toBe(1000);
    run = pressKey(run, 'b', 60_000).run;
    run = pressKey(run, 'c', 60_500).run;
    expect(run.times).toEqual([0, 1000, 1500]);
    expect(run.banked).toBe(1500);
  });

  it('does not spike in the first moments', () => {
    // Six keys in half a second is 120 WPM over that half second.
    expect(liveWpm(6, 500)).toBe(12);
    expect(liveWpm(2, 1)).toBeLessThan(10);
    // After five seconds the live number is the real one.
    expect(liveWpm(41, 8000)).toBe(finalWpm(41, 8000));
    expect(finalWpm(41, 8000)).toBe(60);
  });
});

describe('best scores and the ghost', () => {
  it('keeps the score Type Racer saved', () => {
    localStorage.setItem('devos-typeracer-hs', '64');
    expect(BEST_KEY.code).toBe('devos-typeracer-hs');
    expect(readBest('code')).toBe(64);
    saveRun('code', 'x', 50, [0, 100]);
    expect(readBest('code')).toBe(64);
    saveRun('code', 'x', 80, [0, 100]);
    expect(readBest('code')).toBe(80);
  });

  it('ignores a number only the old paste bug could have saved', () => {
    localStorage.setItem('devos-typeracer-hs', '41230');
    expect(readBest('code')).toBe(0);
    saveRun('code', 'x', 5000, [0]);
    expect(localStorage.getItem('devos-typeracer-hs')).toBe('41230');
  });

  it('keeps code and sentence bests apart', () => {
    saveRun('prose', 'x', 90, [0, 100]);
    expect(readBest('prose')).toBe(90);
    expect(readBest('code')).toBe(0);
  });

  it('replays the best run on a line, key by key', () => {
    saveRun('code', 'x', 60, [0, 100, 400]);
    saveRun('code', 'x', 40, [0, 500, 900]);
    const ghost = readGhost('x', 3);
    expect(ghost?.times).toEqual([0, 100, 400]);
    expect(readGhost('x', 4)).toBeNull();
    expect(ghostProgress({ ghost, best: 60, keys: 3, ms: 100 })).toBeCloseTo(2 / 3);
    expect(ghostProgress({ ghost, best: 60, keys: 3, ms: 250 })).toBeCloseTo(2.5 / 3);
    expect(ghostProgress({ ghost, best: 60, keys: 3, ms: 9000 })).toBe(1);
  });

  it('drives at the best pace on a line never finished, and not at all with no best', () => {
    // 60 keys after the first at 60 WPM take 12 seconds.
    expect(ghostProgress({ ghost: null, best: 60, keys: 61, ms: 6000 })).toBeCloseTo(0.5);
    expect(ghostProgress({ ghost: null, best: 0, keys: 61, ms: 6000 })).toBeNull();
  });

  it('survives broken storage', () => {
    localStorage.setItem('devos-bridge-ghosts', '{nope');
    expect(readGhost('x', 2)).toBeNull();
  });
});

describe('the typing field', () => {
  it('lets exactly one typed character through', () => {
    expect(typedChar('', 'a', 'insertText')).toBe('a');
    expect(typedChar('He', 'Hel', 'insertCompositionText')).toBe('l');
    expect(typedChar('', '\n', 'insertLineBreak')).toBe('\n');
    expect(typedChar('', '\u2019', 'insertText')).toBe("'");
  });

  it('drops pastes, drops, autocorrect swaps, dictation and deletions', () => {
    expect(typedChar('', 'a', 'insertFromPaste')).toBeNull();
    expect(typedChar('', 'a', 'insertFromDrop')).toBeNull();
    expect(typedChar('', 'a', 'insertReplacementText')).toBeNull();
    expect(typedChar('', 'const x', 'insertText')).toBeNull();
    expect(typedChar('helo', 'hello ', 'insertText')).toBeNull();
    expect(typedChar('ab', 'a', 'deleteContentBackward')).toBeNull();
  });
});

describe('what there is to type', () => {
  it('quotes my opinions word for word', () => {
    for (const line of LINES.prose) {
      expect(opinions.some(o => o.startsWith(line.text)), line.text).toBe(true);
    }
  });

  it('is labelled, plain ASCII that a keyboard can produce, and uniquely named', () => {
    const all = [...LINES.code, ...LINES.prose];
    expect(new Set(all.map(l => l.id)).size).toBe(all.length);
    for (const l of all) {
      expect(l.from).toMatch(/^(Adapted from|From my|One of my)/);
      expect(l.text).toMatch(/^[\x20-\x7E\n]+$/);
      expect(l.text).not.toMatch(/ \n/);
    }
  });
});

describe('the bridge', () => {
  it('runs its cables left to right, so the car only drives forward', () => {
    const bridge = bridgeGeometry({ width: 680, top: 22, deck: 270, water: 300, fan: 22 });
    const xs = bridge.cables.map(c => c.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    let last = -Infinity;
    for (let p = 0; p <= 1; p += 0.01) {
      const x = deckPosition(bridge, p);
      expect(x).toBeGreaterThanOrEqual(last);
      last = x;
    }
    expect(deckPosition(bridge, 0)).toBe(bridge.start);
    expect(deckPosition(bridge, 1)).toBeCloseTo(bridge.end);
  });
});
