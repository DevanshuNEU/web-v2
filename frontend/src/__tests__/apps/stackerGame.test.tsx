// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { stubCanvas } from '../setup/canvas';

import GamesApp from '@/components/apps/GamesApp';

/** Every string the game draws on a canvas. */
let drawn: string[] = [];

beforeEach(() => {
  stubCanvas();
  const stub = HTMLCanvasElement.prototype.getContext as unknown as () => CanvasRenderingContext2D;
  HTMLCanvasElement.prototype.getContext = function () {
    const ctx = stub();
    ctx.fillText = (text: string) => { drawn.push(text); };
    return ctx;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
  drawn = [];
  // jsdom lays nothing out; give the scene a phone-sized box so it draws.
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(390);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(700);
  localStorage.clear();
  // The leaderboard is unreachable in tests; the game must not care.
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function openTower(variant: 'mobile' | 'desktop' = 'mobile') {
  render(
    <>
      <button type="button">Elsewhere</button>
      <GamesApp variant={variant} />
    </>,
  );
  await userEvent.click(screen.getByText('Topping Out'));
  return screen.findByTestId('stacker-root');
}

/** Animation frames on a fake clock, so a fall takes the same time on a busy machine. */
const fakeFrames = () => vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
const run = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });

const play = () => screen.getByTestId('stacker-play');
const floorsLabel = () => screen.getByRole('img', { name: /^Topping Out, \d+ floors? stacked$/ }).getAttribute('aria-label');
const status = () => screen.getByRole('status').textContent;
const panel = () => screen.getByTestId('stacker-panel');
const pauseButton = () => screen.getByRole('button', { name: 'Pause' });

/** The first floor always lands. Instant taps after it walk off a narrow top. */
function missAfterOneFloor() {
  fireEvent.pointerDown(play());
  fireEvent.pointerDown(play());
  fireEvent.pointerDown(play());
}

describe('Topping Out: start screen', () => {
  it('opens from the arcade with a named root that takes focus', async () => {
    const root = await openTower();
    expect(root).toHaveAttribute('aria-label', 'Topping Out');
    expect(root).toHaveAttribute('tabindex', '-1');
    expect(root).toHaveFocus();
  });

  it('says how to play, with the sound off and the board one button away', async () => {
    await openTower();
    expect(within(panel()).getByRole('heading', { name: 'Build the tower.' })).toBeInTheDocument();
    expect(within(panel()).getByText(/drop each floor on the last one/i)).toBeInTheDocument();
    expect(within(panel()).getByRole('button', { name: 'Start building' })).toBeInTheDocument();
    expect(within(panel()).getByRole('button', { name: 'See the board' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Back to arcade' })).toBeInTheDocument();
    expect(floorsLabel()).toBe('Topping Out, 0 floors stacked');
  });

  it('says tap on a phone', async () => {
    await openTower('mobile');
    expect(screen.getByText('Tap to drop each floor.')).toBeInTheDocument();
  });

  it('says Space on a computer', async () => {
    await openTower('desktop');
    expect(screen.getByText('Space or click drops a floor. P pauses.')).toBeInTheDocument();
  });

  it('in a short window keeps the title and Start and drops the rest', async () => {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(190);
    await openTower('desktop');
    expect(within(panel()).getByRole('button', { name: 'Start building' })).toBeInTheDocument();
    expect(screen.queryByText(/whatever hangs over/i)).not.toBeInTheDocument();
  });

  it('a tap on the panel text does not start a round', async () => {
    await openTower();
    fireEvent.pointerDown(screen.getByText(/whatever hangs over falls off/i));
    expect(status()).toBe('');
  });
});

describe('Topping Out: taps', () => {
  it('a tap on the scene starts the round without dropping a floor', async () => {
    await openTower();
    fireEvent.pointerDown(play(), { pointerType: 'touch' });
    expect(status()).toBe('Topping Out started.');
    expect(pauseButton()).toBeInTheDocument();
    expect(floorsLabel()).toBe('Topping Out, 0 floors stacked');
  });

  it('the Start button starts the round without dropping a floor', async () => {
    await openTower();
    await userEvent.click(screen.getByRole('button', { name: 'Start building' }));
    expect(status()).toBe('Topping Out started.');
    expect(floorsLabel()).toBe('Topping Out, 0 floors stacked');
  });

  it('one tap drops exactly one floor, and the click that follows drops nothing', async () => {
    await openTower();
    fireEvent.pointerDown(play(), { pointerType: 'touch' });
    fireEvent.pointerDown(play(), { pointerType: 'touch' });
    fireEvent.pointerUp(play(), { pointerType: 'touch' });
    fireEvent.click(play());
    expect(floorsLabel()).toBe('Topping Out, 1 floor stacked');
  });

  it('the play area cannot scroll or zoom while a round runs', async () => {
    await openTower();
    fireEvent.pointerDown(play());
    expect(play().className).toMatch(/touch-none/);
    expect(play().className).toMatch(/select-none/);
    expect(play().className).toMatch(/overscroll-contain/);
  });
});

describe('Topping Out: pause and the end of a run', () => {
  it('a tap on the paused scene resumes without dropping', async () => {
    await openTower();
    fireEvent.pointerDown(play());
    await userEvent.click(pauseButton());
    expect(within(panel()).getByRole('heading', { name: 'Crane’s on hold.' })).toBeInTheDocument();
    fireEvent.pointerDown(play());
    expect(status()).toBe('Topping Out started.');
    expect(floorsLabel()).toBe('Topping Out, 0 floors stacked');
  });

  it('End run keeps the floors you built', async () => {
    await openTower();
    fireEvent.pointerDown(play());
    fireEvent.pointerDown(play());
    await userEvent.click(pauseButton());
    await userEvent.click(within(panel()).getByRole('button', { name: 'End run' }));
    expect(within(panel()).getByRole('heading', { name: 'You called it there.' })).toBeInTheDocument();
    expect(status()).toBe('Run over. 1 floor.');
    expect(localStorage.getItem('devos-stacker-hs')).toBe('1');
  });

  it('a miss ends the run once, saves the best and never writes it on the canvas too', async () => {
    fakeFrames();
    await openTower();
    missAfterOneFloor();
    drawn = [];
    await run(5000);
    expect(within(panel()).getByRole('heading', { name: 'That floor missed.' })).toBeInTheDocument();
    expect(status()).toBe('Run over. 1 floor.');
    expect(localStorage.getItem('devos-stacker-hs')).toBe('1');
    expect(within(panel()).getByText('floor. A new best.')).toBeInTheDocument();
    expect(drawn.length).toBeGreaterThan(0);
    // The only canvas text is the floor count and its one-line callout.
    expect(drawn.filter(t => !/^(\d+|Dead on)$/.test(t))).toEqual([]);
    // Taps on the scene behind the result do not restart or drop.
    fireEvent.pointerDown(play());
    expect(status()).toBe('Run over. 1 floor.');
  });

  it('Run it again starts a fresh tower at once', async () => {
    fakeFrames();
    await openTower();
    missAfterOneFloor();
    await run(5000);
    fireEvent.click(screen.getByRole('button', { name: 'Run it again' }));
    expect(status()).toBe('Topping Out started.');
    expect(floorsLabel()).toBe('Topping Out, 0 floors stacked');
  });

  it('a Space mashed as the floor misses does not skip the result', async () => {
    fakeFrames();
    const root = await openTower('desktop');
    missAfterOneFloor();
    await run(1150);
    expect(status()).toBe('Run over. 1 floor.');
    fireEvent.keyDown(root, { key: ' ' });
    expect(status()).toBe('Run over. 1 floor.');
    await run(500);
    fireEvent.keyDown(root, { key: ' ' });
    expect(status()).toBe('Topping Out started.');
  });
});

describe('Topping Out: keyboard and pausing', () => {
  it('Space starts, then drops one floor per press, ignoring key repeat', async () => {
    const root = await openTower('desktop');
    fireEvent.keyDown(root, { key: ' ' });
    expect(status()).toBe('Topping Out started.');
    expect(floorsLabel()).toBe('Topping Out, 0 floors stacked');
    expect(fireEvent.keyDown(root, { key: ' ' })).toBe(false);
    fireEvent.keyDown(root, { key: ' ', repeat: true });
    fireEvent.keyDown(root, { key: ' ', repeat: true });
    expect(floorsLabel()).toBe('Topping Out, 1 floor stacked');
  });

  it('P pauses and resumes', async () => {
    const root = await openTower('desktop');
    fireEvent.keyDown(root, { key: ' ' });
    fireEvent.keyDown(root, { key: 'p' });
    expect(status()).toBe('Paused.');
    fireEvent.keyDown(root, { key: 'p' });
    expect(status()).toBe('Topping Out started.');
  });

  it('pauses when focus leaves the game, without pulling focus back', async () => {
    await openTower();
    fireEvent.pointerDown(play());
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    act(() => elsewhere.focus());
    expect(status()).toBe('Paused.');
    expect(elsewhere).toHaveFocus();
  });

  it('pauses when the page is hidden', async () => {
    await openTower();
    fireEvent.pointerDown(play());
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    hidden.mockRestore();
    expect(status()).toBe('Paused.');
  });

  it('opens and closes the leaderboard from the start screen', async () => {
    await openTower();
    await userEvent.click(screen.getByRole('button', { name: 'See the board' }));
    expect(screen.getByRole('dialog', { name: 'Topping Out leaderboard' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close leaderboard' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
