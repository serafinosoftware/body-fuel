import type { AlertKind } from '../domain/types';

/** Short haptic pattern on devices that support the Vibration API. */
export function vibrateForAlert(kind: AlertKind): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(kind === 'empty' ? [250, 100, 250, 100, 450] : [100, 60, 100]);
  } catch {
    // Haptics are optional.
  }
}
