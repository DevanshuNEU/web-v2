// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import BridgeGame from '@/components/apps/games/bridge/BridgeGame';
import { LINES } from '@/components/apps/games/bridge/snippets';
import { setArcadeSound, isArcadeSoundOn } from '@/components/apps/games/shared/sound';
import { stubCanvas } from '../setup/canvas';

beforeEach(() => {
  localStorage.clear();
  stubCanvas();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
});
afterEach(() => { setArcadeSound(false); vi.useRealTimers(); vi.unstubAllGlobals(); });

const field = () => screen.getByRole('textbox', { name: 'Type the text shown' }) as HTMLTextAreaElement;

function key(ch: string, inputType = 'insertText') {
  const el = field();
  fireEvent.input(el, { target: { value: el.value + ch }, inputType });
}

/** Type the rest of the current line, one key every `step` ms. */
function typeLine(text: string, step = 120) {
  for (const ch of text.replace(/\n +/g, '\n')) {
    act(() => { vi.advanceTimersByTime(step); });
    key(ch);
  }
}

const cursor = () => screen.getByTestId('cursor').textContent;

describe('Light the Bridge', () => {
  it('starts on the line itself, with code on a computer and a sentence on a phone', () => {
    const desk = render(<BridgeGame onBack={() => {}} isMobile={false} />);
    expect(screen.getByText("Adapted from Overhear's ID check")).toBeInTheDocument();
    expect(screen.getByText('Start typing. The clock starts on your first key.')).toBeInTheDocument();
    desk.unmount();
    render(<BridgeGame onBack={() => {}} isMobile />);
    expect(screen.getByText('One of my opinions')).toBeInTheDocument();
    expect(screen.getByText('Tap the card and type. The clock starts on your first key.')).toBeInTheDocument();
  });

  it('keeps Back on a short landscape phone until the keyboard is in use', () => {
    vi.stubGlobal('visualViewport', { height: 260, scale: 1, offsetTop: 0, addEventListener: () => {}, removeEventListener: () => {} });
    render(<BridgeGame onBack={() => {}} isMobile />);
    const back = () => screen.queryByRole('button', { name: 'Back to arcade' });
    expect(back()).toBeInTheDocument();
    act(() => { field().focus(); });
    expect(back()).not.toBeInTheDocument();
    act(() => { field().blur(); });
    expect(back()).toBeInTheDocument();
  });

  it('shows the new best in the bar even when storage is blocked', () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    render(<BridgeGame onBack={() => {}} isMobile={false} />);
    expect(screen.queryByText('Best')).not.toBeInTheDocument();
    typeLine(LINES.code[0].text);
    expect(screen.getByText('Best')).toBeInTheDocument();
    blocked.mockRestore();
  });

  it('has autocorrect and autocapitalize off', () => {
    render(<BridgeGame onBack={() => {}} isMobile />);
    expect(field()).toHaveAttribute('autocorrect', 'off');
    expect(field()).toHaveAttribute('autocapitalize', 'off');
    expect(field()).toHaveAttribute('spellcheck', 'false');
  });

  it('says which key it wanted after a wrong one', () => {
    render(<BridgeGame onBack={() => {}} isMobile />);
    key('x');
    expect(screen.getByText('That key should be I')).toBeInTheDocument();
    expect(screen.getByTestId('cursor')).toHaveAttribute('data-miss', 'true');
    expect(cursor()).toBe('I');
  });

  it('never counts a paste', () => {
    render(<BridgeGame onBack={() => {}} isMobile={false} />);
    const text = LINES.code[0].text;
    fireEvent.paste(field(), { clipboardData: { getData: () => text } });
    expect(screen.getByText("Pasting doesn't count. Type it out.")).toBeInTheDocument();
    fireEvent.input(field(), { target: { value: text }, inputType: 'insertFromPaste' });
    fireEvent.input(field(), { target: { value: text }, inputType: 'insertText' });
    expect(cursor()).toBe(text[0]);
    expect(localStorage.getItem('devos-typeracer-hs')).toBeNull();
  });

  it('finishes a run, saves the best and offers the next line or the same one', () => {
    render(<BridgeGame onBack={() => {}} isMobile={false} />);
    typeLine(LINES.code[0].text);
    act(() => { vi.advanceTimersByTime(800); });
    expect(screen.getByRole('heading', { name: 'Bridge is lit.' })).toBeInTheDocument();
    expect(screen.getByText(/100% accuracy in .* Next time a ghost car drives this run\./)).toBeInTheDocument();
    const saved = Number(localStorage.getItem('devos-typeracer-hs'));
    expect(saved).toBeGreaterThan(60);
    expect(saved).toBeLessThan(140);
    expect(screen.getByRole('button', { name: 'Next line' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Same line again' }));
    expect(screen.queryByRole('heading', { name: 'Bridge is lit.' })).not.toBeInTheDocument();
    expect(field()).toHaveFocus();
    typeLine(LINES.code[0].text, 90);
    act(() => { vi.advanceTimersByTime(800); });
    expect(screen.getByText(/WPM faster than your best on this line\./)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next line' }));
    expect(screen.getByText('Line 2 of 4')).toBeInTheDocument();
  });

  it('starts the line over from the header and with Esc', () => {
    render(<BridgeGame onBack={() => {}} isMobile={false} />);
    key('/');
    key('/');
    expect(cursor()).toBe(' ');
    fireEvent.click(screen.getByRole('button', { name: 'Start this line over' }));
    expect(cursor()).toBe('/');
    key('/');
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(cursor()).toBe('/');
  });

  it('stops the clock when you look away', () => {
    render(<BridgeGame onBack={() => {}} isMobile={false} />);
    act(() => { vi.advanceTimersByTime(200); });
    key('/');
    fireEvent.blur(field());
    expect(screen.getByText('Paused. Click the card to keep going.')).toBeInTheDocument();
  });

  it('is silent until asked', () => {
    render(<BridgeGame onBack={() => {}} isMobile={false} />);
    const sound = screen.getByRole('button', { name: 'Sound' });
    expect(sound).toHaveAttribute('aria-pressed', 'false');
    expect(isArcadeSoundOn()).toBe(false);
    fireEvent.click(sound);
    expect(sound).toHaveAttribute('aria-pressed', 'true');
  });
});
