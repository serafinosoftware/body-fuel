import { DRAIN_PER_MS, FUEL_CAPACITY, LOW_FUEL_THRESHOLD } from './constants';
import type { AlertState, FuelAlertEvent, FuelStatus } from './types';

export function clampFuel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.min(FUEL_CAPACITY, Math.max(0, value));
  return Math.round(clamped * 100) / 100;
}

export function getFuelStatus(fuel: number): FuelStatus {
  if (fuel <= 0) return 'empty';
  if (fuel <= LOW_FUEL_THRESHOLD) return 'low';
  return 'ok';
}

/** Fuel remaining after a span of time, never below zero. */
export function fuelAfterElapsed(startFuel: number, elapsedMs: number): number {
  if (elapsedMs <= 0) return clampFuel(startFuel);
  return clampFuel(startFuel - DRAIN_PER_MS * elapsedMs);
}

export function fuelAtTime(fuel: number, from: number, to: number): number {
  return fuelAfterElapsed(fuel, to - from);
}

export function applyFill(fuel: number, fillAmount: number): number {
  if (!Number.isFinite(fillAmount) || fillAmount <= 0) return clampFuel(fuel);
  return clampFuel(fuel + fillAmount);
}

export const NO_ALERTS: AlertState = {
  lowNotified: false,
  emptyNotified: false,
};

/**
 * Update alert episode flags after fuel changes.
 * - Entering low arms the low alert.
 * - Entering empty arms the empty alert.
 * - Returning above the warning threshold re-arms both.
 */
export function nextAlertState(
  previous: AlertState,
  previousFuel: number,
  nextFuel: number,
): AlertState {
  const previousStatus = getFuelStatus(previousFuel);
  const nextStatus = getFuelStatus(nextFuel);

  if (nextStatus === 'ok') {
    return { lowNotified: false, emptyNotified: false };
  }

  if (nextStatus === 'low') {
    return {
      lowNotified: previousStatus === 'low' ? previous.lowNotified : true,
      emptyNotified: false,
    };
  }

  // Empty fuel.
  return {
    lowNotified: true,
    emptyNotified: previousStatus === 'empty' ? previous.emptyNotified : true,
  };
}

/**
 * New alert events produced by a state change. A direct jump to empty emits one
 * empty alert rather than both alerts.
 */
export function getNewAlerts(
  previous: AlertState,
  next: AlertState,
  fuel: number,
): FuelAlertEvent[] {
  if (next.emptyNotified && !previous.emptyNotified) {
    return [{ kind: 'empty', fuel }];
  }
  if (next.lowNotified && !previous.lowNotified && getFuelStatus(fuel) === 'low') {
    return [{ kind: 'low', fuel }];
  }
  return [];
}

export function fuelRounded(fuel: number): number {
  return Math.round(clampFuel(fuel));
}

export type { AlertState };
export { LOW_FUEL_THRESHOLD };
