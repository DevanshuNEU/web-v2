// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GamesApp from '@/components/apps/GamesApp';
import { TouchButton } from '@/components/apps/games/shared/TouchButton';
import { useGameLoop, FIXED_DT } from '@/components/apps/games/shared/useGameLoop';
import { stubCanvas } from '../setup/canvas';

beforeEach(() => {
  localStorage.clear();
  stubCanvas();
  vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ game: 'platformer', all: [], week: [], me: null, token: 't' }) })));
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('Arcade launcher', () => {
  it('lists the four games, the platformer first, then the leaderboards', () => {
    render(<GamesApp variant="mobile" />);
    const rows = screen.getAllByTestId('index-row').map(r => r.querySelector('.font-display')?.textContent);
    expect(rows).toEqual(['Main Character', 'Light the Bridge', 'Amber Line', 'Topping Out']);
    expect(screen.getByRole('button', { name: /Leaderboards/ })).toBeInTheDocument();
    expect(screen.getByText('Four games, one night in Boston.')).toBeInTheDocument();
  });

  it('leaves the controls to each game, so the list shows no instructions', () => {
    render(<GamesApp variant="desktop" />);
    expect(screen.queryByText(/Space to jump|Swipe anywhere|Tap anywhere/)).not.toBeInTheDocument();
  });

  it('shows the best score saved on this device', () => {
    localStorage.setItem('devos-stacker-hs', '27');
    render(<GamesApp variant="mobile" />);
    expect(screen.getByRole('button', { name: /Topping Out/ })).toHaveTextContent('Best 27 floors');
    expect(screen.getByRole('button', { name: /Amber Line/ })).not.toHaveTextContent('Best');
  });

  it('keeps a phone sentence best off the computer, and shows the old Type Racer best until there is one', () => {
    localStorage.setItem('devos-bridge-prose-hs', '90');
    const desk = render(<GamesApp variant="desktop" />);
    expect(screen.getByRole('button', { name: /Light the Bridge/ })).not.toHaveTextContent('Best');
    desk.unmount();
    localStorage.removeItem('devos-bridge-prose-hs');
    localStorage.setItem('devos-typeracer-hs', '64');
    render(<GamesApp variant="mobile" />);
    expect(screen.getByRole('button', { name: /Light the Bridge/ })).toHaveTextContent('Best 64 WPM');
  });

  it('opens the leaderboards with a tab per game and returns focus to the row on Back', async () => {
    render(<GamesApp variant="mobile" />);
    await userEvent.click(screen.getByRole('button', { name: /Leaderboards/ }));
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map(t => t.textContent)).toEqual(['Main Character', 'Endless', 'Amber Line', 'Topping Out', 'This week', 'All time']);
    expect(await screen.findByText('No scores this week yet.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Topping Out' }));
    expect(screen.getByRole('tab', { name: 'Topping Out' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Back to arcade' }));
    expect(await screen.findByRole('button', { name: /Leaderboards/ })).toHaveFocus();
  });
});

describe('TouchButton', () => {
  it('presses on pointerdown and releases on pointerup, without waiting for a click', () => {
    const onPress = vi.fn(); const onRelease = vi.fn();
    render(<TouchButton label="Jump" onPress={onPress} onRelease={onRelease}>J</TouchButton>);
    const b = screen.getByRole('button', { name: 'Jump' });
    fireEvent.pointerDown(b, { pointerId: 1 });
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRelease).not.toHaveBeenCalled();
    fireEvent.pointerUp(b, { pointerId: 1 });
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it('releases when the finger slides off or the touch is cancelled', () => {
    const onRelease = vi.fn();
    render(<TouchButton label="Right" onPress={() => {}} onRelease={onRelease}>R</TouchButton>);
    const b = screen.getByRole('button', { name: 'Right' });
    fireEvent.pointerDown(b, { pointerId: 2 });
    fireEvent.pointerCancel(b, { pointerId: 2 });
    expect(onRelease).toHaveBeenCalledTimes(1);
    // A stray up after the cancel does not release twice.
    fireEvent.pointerUp(b, { pointerId: 2 });
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it('works from the keyboard (Enter arrives as a click with detail 0)', () => {
    const onPress = vi.fn(); const onRelease = vi.fn();
    render(<TouchButton label="Jump" onPress={onPress} onRelease={onRelease}>J</TouchButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Jump' }), { detail: 0 });
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it('ignores the click a real tap sends after pointerdown, so one tap is one press', () => {
    const onPress = vi.fn();
    render(<TouchButton label="Jump" onPress={onPress}>J</TouchButton>);
    const b = screen.getByRole('button', { name: 'Jump' });
    fireEvent.pointerDown(b, { pointerId: 1 });
    fireEvent.pointerUp(b, { pointerId: 1 });
    fireEvent.click(b, { detail: 1 });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is at least 48px square by default (the thumb floor)', () => {
    render(<TouchButton label="Jump" onPress={() => {}}>J</TouchButton>);
    const style = screen.getByRole('button', { name: 'Jump' }).style;
    expect(parseInt(style.width, 10)).toBeGreaterThanOrEqual(48);
    expect(parseInt(style.height, 10)).toBeGreaterThanOrEqual(48);
  });
});

describe('useGameLoop', () => {
  it('runs fixed 120 Hz updates whatever the frame rate, and renders once per frame', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const update = vi.fn(); const render = vi.fn();
    renderHook(() => useGameLoop({ running: true, update, render }));
    act(() => { vi.advanceTimersByTime(1000); });
    // About 120 updates in a second of frames, each with the fixed dt.
    expect(update.mock.calls.length).toBeGreaterThanOrEqual(110);
    expect(update.mock.calls.length).toBeLessThanOrEqual(122);
    expect(update.mock.calls.every(c => c[0] === FIXED_DT)).toBe(true);
    expect(render.mock.calls.length).toBeGreaterThan(30);
  });

  it('does not run while stopped', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const update = vi.fn();
    renderHook(() => useGameLoop({ running: false, update, render: () => {} }));
    act(() => { vi.advanceTimersByTime(500); });
    expect(update).not.toHaveBeenCalled();
  });

  it('calls onHidden when the page is hidden', () => {
    const onHidden = vi.fn();
    renderHook(() => useGameLoop({ running: false, update: () => {}, render: () => {}, onHidden }));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onHidden).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });
});

describe('Amber Line, a full round', () => {
  // jsdom lays nothing out, and the scene waits for a box before it moves.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(700);
  });
  afterEach(() => { vi.restoreAllMocks(); });

  it('starts, crashes into the wall, says so and shows the leaderboard card', async () => {
    render(<GamesApp variant="mobile" />);
    await userEvent.click(screen.getByText('Amber Line'));
    expect(await screen.findByRole('heading', { name: 'Amber Line' })).toBeInTheDocument();
    const realTimeout = globalThis.setTimeout;
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] });
    // The scene's loop started on a real frame; let it land so the next one is faked.
    await act(() => new Promise(done => { realTimeout(done, 60); }));
    expect(screen.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Start the line' }));
    // Chill speed: 220ms a move from x = 10 heading right, the wall is 10 moves away.
    await act(async () => { vi.advanceTimersByTime(4000); });
    expect(screen.getByRole('button', { name: 'Run it again' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See the board' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Run over/);
  });

  it('pauses when she switches apps', async () => {
    render(<GamesApp variant="mobile" />);
    await userEvent.click(screen.getByText('Amber Line'));
    await screen.findByRole('heading', { name: 'Amber Line' });
    fireEvent.click(screen.getByRole('button', { name: 'Start the line' }));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    expect(screen.getByRole('heading', { name: 'Holding at the platform.' })).toBeInTheDocument();
  });
});

describe('TouchButton when the browser refuses pointer capture', () => {
  it('still presses (capture is best effort)', () => {
    const onPress = vi.fn();
    render(<TouchButton label="Dash" onPress={onPress}>D</TouchButton>);
    const b = screen.getByRole('button', { name: 'Dash' });
    b.setPointerCapture = () => { throw new DOMException('No active pointer', 'NotFoundError'); };
    fireEvent.pointerDown(b, { pointerId: 7 });
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Arcade launcher: Main Character is the featured game', () => {
  it('starts its story where Chapter 1 does, in Austin', () => {
    render(<GamesApp variant="desktop" />);
    expect(screen.getByText('Austin to Boston, four chapters.')).toBeInTheDocument();
  });

  it('moves between the places with the arrow keys and opens one with Enter', async () => {
    render(<GamesApp variant="desktop" />);
    const places = screen.getAllByTestId('index-row');
    places[0].focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(places[1]).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(places[3]).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(await screen.findByTestId('bridge-root')).toBeInTheDocument();
  });
});
