// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import SnakeGame from '@/components/apps/games/snake/SnakeGame';
import { createSnake, step, type SnakeState } from '@/components/apps/games/snake/logic';
import {
  RING_SECONDS, advance, attract, autopilot, move, newRide, posedRide, seededPick, type Ride,
} from '@/components/apps/games/snake/ride';
import { carPoses } from '@/components/apps/games/snake/track';
import { setArcadeSound, isArcadeSoundOn } from '@/components/apps/games/shared/sound';
import { stubCanvas } from '../setup/canvas';

const far = () => ({ x: 0, y: 19 });

/** A ride with the rider `gap` cells straight ahead of the engine. */
function facingRider(gap: number): Ride {
  const ride = newRide(far);
  return { ...ride, snake: { ...ride.snake, food: { x: 10 + gap, y: 10 } } };
}

describe('the ring and the streak', () => {
  it('counts a rider reached inside the ring, and starts again after it runs out', () => {
    let ride = facingRider(1);
    const first = move(ride, 160, () => ({ x: 12, y: 10 }));
    expect(first.event).toMatchObject({ type: 'rider', streak: 1, score: 1 });
    expect(first.ride.ring).toBe(RING_SECONDS);

    const second = move(first.ride, 160, () => ({ x: 14, y: 10 }));
    expect(second.event).toMatchObject({ type: 'rider', streak: 2, score: 2 });

    // Let the ring run out on the way to the third.
    ride = { ...second.ride, ring: 0.1 };
    ride = move(ride, 160, far).ride;
    const third = move(ride, 160, far);
    expect(third.event).toMatchObject({ type: 'rider', streak: 1, score: 3 });
    expect(third.ride.bestStreak).toBe(2);
  });

  it('scores one point a rider, whatever the streak', () => {
    let ride = facingRider(1);
    for (let i = 0; i < 5; i++) {
      const x = 12 + i;
      ride = move(ride, 100, () => ({ x, y: 10 })).ride;
    }
    expect(ride.snake.score).toBe(5);
    expect(ride.snake.body).toHaveLength(6);
  });

  it('moves at the speeds the board already knows', () => {
    const at = (speed: 'chill' | 'classic' | 'fast') => advance(newRide(far), 660, speed, far).ride.snake.body[0].x - 10;
    expect([at('chill'), at('classic'), at('fast')]).toEqual([3, 4, 5]);
  });
});

describe('how a run ends', () => {
  it('says the wall', () => {
    const { events } = advance(newRide(far), 160 * 10, 'classic', far);
    expect(events).toEqual([{ type: 'crash', reason: 'wall', cell: { x: 19, y: 10 } }]);
  });

  it('says your own train', () => {
    const ride = newRide(far);
    const body = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }];
    const moved = move({ ...ride, snake: { ...ride.snake, body, prev: body, dir: 'DOWN' } }, 160, far);
    expect(moved.event).toMatchObject({ type: 'crash', reason: 'train' });
    expect(moved.ride.crash).toBe('train');
  });
});

describe('the self-driving run', () => {
  it('goes to the rider without hitting anything', () => {
    let s: SnakeState = createSnake(seededPick(3));
    const pick = seededPick(8);
    for (let i = 0; i < 200 && s.score < 10; i++) s = step({ ...s, dir: autopilot(s), queue: [] }, pick);
    expect(s.over).toBe(false);
    expect(s.score).toBe(10);
  });

  it('starts over before the board gets crowded', () => {
    let ride = posedRide();
    for (let i = 0; i < 2000; i++) {
      ride = attract(ride, 200);
      expect(ride.snake.score).toBeLessThan(16);
      expect(ride.snake.over).toBe(false);
    }
  });

  it('holds the same posed train every visit', () => {
    expect(posedRide().snake.body).toEqual(posedRide().snake.body);
    expect(posedRide().snake.score).toBe(7);
  });
});

describe('cars on the track', () => {
  // The engine has just turned down; the cars behind are still heading right.
  const corner: SnakeState = {
    ...createSnake(far),
    dir: 'DOWN',
    prev: [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }],
    body: [{ x: 5, y: 6 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }],
  };

  it('lines the cars up a cell apart when a move ends', () => {
    const poses = carPoses(corner, 1);
    // The car on the corner sits on the curve through it.
    expect(poses.map(p => [p.x, p.y])).toEqual([[5.5, 6.5], [5.375, 5.625], [4.5, 5.5], [3.5, 5.5]]);
  });

  it('takes the corner as a curve, never leaving the cells it covers', () => {
    for (let a = 0; a <= 1; a += 0.05) {
      for (const p of carPoses(corner, a)) {
        expect(p.x).toBeGreaterThanOrEqual(2.5);
        expect(p.x).toBeLessThanOrEqual(5.5);
        expect(p.y).toBeGreaterThanOrEqual(5.5);
        expect(p.y).toBeLessThanOrEqual(6.5);
      }
    }
  });

  it('gives a lone engine a place and a heading', () => {
    expect(carPoses(createSnake(far), 0)).toEqual([{ x: 10.5, y: 10.5, angle: 0 }]);
  });
});

describe('Amber Line, playing', () => {
  beforeEach(() => {
    localStorage.clear();
    stubCanvas();
    // Riders wait in the top left corner, never on the way to the wall.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    // jsdom lays nothing out, and the scene waits for a box before it draws.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(520);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(520);
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ token: 't', all: [], week: [], me: null }) })));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'Date'] });
  });
  afterEach(() => {
    setArcadeSound(false);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  const title = () => screen.queryByRole('heading', { level: 3 })?.textContent ?? null;
  const open = () => {
    render(<SnakeGame onBack={() => {}} isMobile={false} />);
    return screen.getByTestId('snake-root');
  };

  it('starts with sound off', () => {
    open();
    expect(isArcadeSoundOn()).toBe(false);
    expect(screen.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('stops drawing once the crash has played out', () => {
    const root = open();
    fireEvent.keyDown(root, { key: ' ' });
    wait(8000);
    expect(title()).not.toBeNull();
    wait(2000);
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    wait(500);
    expect(frames).not.toHaveBeenCalled();
  });

  it('runs into the wall, says so, and starts again from Space', () => {
    const root = open();
    fireEvent.keyDown(root, { key: ' ' });
    expect(title()).toBeNull();
    // Ten cells to the wall at Classic.
    wait(1900);
    expect(screen.getByRole('status')).toHaveTextContent('Run over. 0 riders.');
    // A Space before the panel is up does not skip past the crash.
    fireEvent.keyDown(root, { key: ' ' });
    wait(800);
    expect(title()).toBe('The wall was there first.');
    expect(screen.getByRole('button', { name: 'Run it again' })).toBeInTheDocument();
    fireEvent.keyDown(root, { key: ' ' });
    expect(title()).toBeNull();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('starts from Space with a speed radio focused, and leaves it its arrows', () => {
    open();
    const fast = screen.getByRole('radio', { name: 'Fast' });
    fireEvent.click(fast);
    expect(fireEvent.keyDown(fast, { key: 'ArrowLeft' })).toBe(true);
    fireEvent.keyDown(fast, { key: ' ' });
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('holds the train while paused, and can end the run from there', () => {
    const root = open();
    fireEvent.keyDown(root, { key: ' ' });
    wait(300);
    fireEvent.keyDown(root, { key: 'Escape' });
    expect(title()).toBe('Holding at the platform.');
    wait(5000);
    expect(title()).toBe('Holding at the platform.');
    fireEvent.click(screen.getByRole('button', { name: 'End run' }));
    wait(20);
    expect(title()).toBe('You ended the run.');
  });

  it('starts over from the header', () => {
    const root = open();
    fireEvent.keyDown(root, { key: ' ' });
    wait(1200);
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
    // A fresh engine is back at the middle, so the wall is another ten moves off.
    wait(1200);
    expect(title()).toBeNull();
  });
});
