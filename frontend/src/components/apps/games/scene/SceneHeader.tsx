'use client';

import { ArrowCounterClockwise, ArrowLeft, Pause, Play, SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react';
import { HudStat } from '../shared/chrome';
import { useArcadeSound } from '../shared/sound';

const ICON_BUTTON =
  'inline-flex min-h-11 min-w-11 flex-shrink-0 items-center justify-center rounded-[8px] text-text-secondary ' +
  'transition-[color,background-color,transform] duration-fast ease-out hover:bg-text/[0.06] hover:text-text active:scale-95';

export interface SceneStat {
  label: string;
  value: string | number;
  /** Dropped on a phone-width window. */
  wideOnly?: boolean;
}

/** The bar over a scene: back, name, the numbers, sound, and pause or start over when given. */
export default function SceneHeader({
  title, stats, onBack, onRestart, restartLabel = 'Start over', onPause, paused = false,
}: {
  title: string;
  stats: SceneStat[];
  onBack: () => void;
  onRestart?: () => void;
  restartLabel?: string;
  /** Shows a pause button that reads Resume while `paused`. */
  onPause?: () => void;
  paused?: boolean;
}) {
  const [sound, setSound] = useArcadeSound();
  return (
    <div className="flex flex-shrink-0 items-center gap-1 border-b border-border px-1 py-1 [@container(min-width:520px)]:gap-2 [@container(min-width:520px)]:px-2">
      <button type="button" onClick={onBack} className={ICON_BUTTON} aria-label="Back to arcade">
        <ArrowLeft size={18} aria-hidden />
      </button>
      <h2 className="min-w-0 truncate font-display text-body leading-tight text-text [@container(min-width:520px)]:text-lead">
        {title}
      </h2>
      <div className="flex-1" />
      <div className="flex flex-shrink-0 items-center gap-3 [@container(min-width:520px)]:gap-5">
        {stats.map(s => (
          <HudStat key={s.label} label={s.label} value={s.value} narrowHidden={s.wideOnly} />
        ))}
      </div>
      <div className="flex flex-shrink-0">
        <button
          type="button"
          onClick={() => setSound(!sound)}
          // Keeps focus, and a phone's keyboard, where the typing is.
          onMouseDown={e => e.preventDefault()}
          className={ICON_BUTTON}
          aria-label="Sound"
          aria-pressed={sound}
          title={sound ? 'Sound on' : 'Sound off'}
        >
          {sound ? <SpeakerHigh size={18} aria-hidden /> : <SpeakerSlash size={18} aria-hidden />}
        </button>
        {onPause && (
          <button type="button" onClick={onPause} className={ICON_BUTTON} aria-label={paused ? 'Resume' : 'Pause'} title={paused ? 'Resume' : 'Pause'}>
            {paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
          </button>
        )}
        {onRestart && (
          <button type="button" onClick={onRestart} className={ICON_BUTTON} aria-label={restartLabel} title={restartLabel}>
            <ArrowCounterClockwise size={18} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
