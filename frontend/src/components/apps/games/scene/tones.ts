/**
 * Soft sounds for the night scenes: sine and triangle tones with a short
 * attack, so nothing clicks. They go through the Arcade's shared audio graph,
 * which is null while sound is off (the default), so a call is always safe.
 */

import { arcadeAudio } from '../shared/sound';

export function tone(
  freq: number,
  { at = 0, length = 0.1, volume = 0.06, type = 'sine' }: { at?: number; length?: number; volume?: number; type?: OscillatorType } = {},
) {
  const audio = arcadeAudio();
  if (!audio) return;
  try {
    const { ctx, master } = audio;
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + length + 0.02);
  } catch {
    /* audio unavailable */
  }
}

export const tones = {
  /** A small tick for a right key or a move. The pitch walks a little so it never drones. */
  tick: (step = 0) => tone(880 + (step % 5) * 40, { length: 0.05, volume: 0.035, type: 'triangle' }),
  /** A low note for a mistake. */
  miss: () => tone(150, { length: 0.18, volume: 0.11, type: 'triangle' }),
  /** Two notes for something collected or landed well. Climbs with the streak. */
  chime: (streak = 0) => {
    const base = 523 * Math.pow(2, Math.min(streak, 8) / 12);
    tone(base, { length: 0.18, volume: 0.09 });
    tone(base * 1.5, { at: 0.07, length: 0.28, volume: 0.07 });
  },
  /** Two falling notes when a run ends. */
  end: () => {
    tone(392, { length: 0.3, volume: 0.09 });
    tone(294, { at: 0.14, length: 0.4, volume: 0.09 });
  },
  /** Four rising notes at a finish. */
  rise: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.09, length: 0.5, volume: 0.09 })),
};
