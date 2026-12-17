import type { AlertKind } from '../domain/types';

interface ToneStep {
  frequency: number;
  start: number;
  duration: number;
  type: OscillatorType;
  volume: number;
  endFrequency?: number;
}

const LOW_FUEL_PATTERN: ToneStep[] = [
  { frequency: 880, start: 0, duration: 0.16, type: 'triangle', volume: 0.16 },
  { frequency: 880, start: 0.24, duration: 0.16, type: 'triangle', volume: 0.16 },
  { frequency: 659.25, start: 0.48, duration: 0.32, type: 'triangle', volume: 0.16, endFrequency: 587.33 },
];

const EMPTY_FUEL_PATTERN: ToneStep[] = [
  { frequency: 246.94, start: 0, duration: 0.24, type: 'sawtooth', volume: 0.11, endFrequency: 196 },
  { frequency: 196, start: 0.32, duration: 0.24, type: 'sawtooth', volume: 0.12, endFrequency: 155.56 },
  { frequency: 155.56, start: 0.64, duration: 0.34, type: 'sawtooth', volume: 0.13, endFrequency: 123.47 },
  { frequency: 123.47, start: 1.1, duration: 0.55, type: 'sawtooth', volume: 0.13, endFrequency: 92.5 },
];

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioContext) return audioContext;
  const AudioContextCtor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return null;
  try {
    audioContext = new AudioContextCtor();
    return audioContext;
  } catch {
    return null;
  }
}

/** Call from a user gesture so later timer alerts are allowed to make sound. */
export function unlockAudio(): void {
  const context = getAudioContext();
  if (!context) return;
  if (context.state === 'suspended') {
    void context.resume().catch(() => undefined);
  }
}

function schedulePattern(context: AudioContext, pattern: ToneStep[]): void {
  const baseTime = context.currentTime + 0.02;
  for (const step of pattern) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const startAt = baseTime + step.start;
    const endAt = startAt + step.duration;

    oscillator.type = step.type;
    oscillator.frequency.setValueAtTime(step.frequency, startAt);
    if (step.endFrequency !== undefined) {
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(20, step.endFrequency),
        endAt,
      );
    }

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(step.volume, startAt + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, endAt);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(endAt + 0.03);
  }
}

/** Play the synthesized warning tone. Returns false if audio is unavailable. */
export function playAlertTone(kind: AlertKind): boolean {
  const context = getAudioContext();
  if (!context) return false;

  const pattern = kind === 'empty' ? EMPTY_FUEL_PATTERN : LOW_FUEL_PATTERN;
  const run = () => {
    try {
      schedulePattern(context, pattern);
    } catch {
      // Audio errors should never affect the fuel warning itself.
    }
  };

  if (context.state === 'suspended') {
    context
      .resume()
      .then(run)
      .catch(() => undefined);
  } else {
    run();
  }
  return true;
}
