import { countLogsInRange } from './actions';
import { FUEL_BAR_COUNT, FUEL_CAPACITY, LOW_FUEL_THRESHOLD } from './constants';
import { addCalendarDays, nextDayStart, startOfDay, startOfWeek } from './dates';
import type {
  ActionLog,
  AlertKind,
  AlertState,
  FuelAction,
  FuelAlertEvent,
  FuelStatus,
  Period,
} from './types';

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

/**
 * Number of whole bars lit on the gauge. Fuel is only displayed in discrete
 * bars: any fuel above zero lights the first bar, and a full tank lights all.
 */
export function fuelBarCount(fuel: number): number {
  const clamped = clampFuel(fuel);
  if (clamped <= 0) return 0;
  return Math.min(FUEL_BAR_COUNT, Math.ceil((clamped * FUEL_BAR_COUNT) / FUEL_CAPACITY));
}

export interface WindowStatus {
  period: Period;
  start: number;
  end: number;
  /** Total required completions for every enabled action in this period. */
  required: number;
  /** Completions counted toward the requirement, capped per action. */
  completed: number;
  /** Completed / required, from 0 to 1. */
  progress: number;
  complete: boolean;
  /** Fuel this window began with: 100 after a kept window, 0 after a missed one. */
  startFuel: number;
  /** Fuel contributed by this window at the moment it was evaluated. */
  fuel: number;
}

function windowBounds(period: Period, ts: number): { start: number; end: number } {
  if (period === 'daily') {
    return { start: startOfDay(ts), end: nextDayStart(ts) };
  }
  const start = startOfWeek(ts);
  return { start, end: addCalendarDays(start, 7) };
}

function previousWindowBounds(
  period: Period,
  start: number,
): { start: number; end: number } {
  const previousStart = addCalendarDays(start, period === 'daily' ? -1 : -7);
  return { start: previousStart, end: start };
}

function actionsForPeriod(actions: FuelAction[], period: Period): FuelAction[] {
  return actions.filter((action) => action.enabled && action.period === period);
}

/**
 * A window passes only when every enabled action in that period reached its
 * own target. Extra completions of one action never cover another action.
 */
export function windowPassed(
  actions: FuelAction[],
  logs: ActionLog[],
  period: Period,
  start: number,
  end: number,
): boolean {
  const required = actionsForPeriod(actions, period);
  if (required.length === 0) return true;
  return required.every(
    (action) => countLogsInRange(logs, action.id, start, end) >= action.target,
  );
}

function windowStartFuel(
  actions: FuelAction[],
  logs: ActionLog[],
  period: Period,
  start: number,
  startedAt: number,
): number {
  // The first window (or a window before the account existed) starts full.
  if (start <= startedAt) return FUEL_CAPACITY;

  const previous = previousWindowBounds(period, start);
  // A partial first window is not held against the next window.
  if (startedAt > previous.start && startedAt < previous.end) return FUEL_CAPACITY;

  return windowPassed(actions, logs, period, previous.start, previous.end)
    ? FUEL_CAPACITY
    : 0;
}

/**
 * Fuel for one period at a moment in time. The window drains evenly from its
 * starting fuel to zero across the window, while required completions raise
 * the floor. A finished window that missed a target is worth nothing.
 */
export function windowStatusAt(
  actions: FuelAction[],
  logs: ActionLog[],
  startedAt: number,
  period: Period,
  ts: number,
): WindowStatus | null {
  const enabled = actionsForPeriod(actions, period);
  if (enabled.length === 0) return null;

  const { start, end } = windowBounds(period, ts);
  let required = 0;
  let completed = 0;
  for (const action of enabled) {
    required += action.target;
    completed += Math.min(
      action.target,
      countLogsInRange(logs, action.id, start, end),
    );
  }

  const progress = required === 0 ? 1 : completed / required;
  const complete = completed >= required;
  const startFuel = windowStartFuel(actions, logs, period, start, startedAt);
  const effectiveStart = Math.max(start, startedAt);
  const span = end - effectiveStart;
  const elapsed =
    span <= 0 ? 1 : Math.min(1, Math.max(0, (ts - effectiveStart) / span));
  const drainFuel = startFuel * (1 - elapsed);
  const fuel = complete
    ? FUEL_CAPACITY
    : Math.max(drainFuel, progress * FUEL_CAPACITY);

  return {
    period,
    start,
    end,
    required,
    completed,
    progress,
    complete,
    startFuel,
    fuel: clampFuel(fuel),
  };
}

/**
 * The gauge is the weakest active window. Daily and weekly requirements are
 * both mandatory; a period with no enabled actions imposes no constraint.
 */
export function computeFuel(
  actions: FuelAction[],
  logs: ActionLog[],
  startedAt: number,
  now: number,
): number {
  const windows = [
    windowStatusAt(actions, logs, startedAt, 'daily', now),
    windowStatusAt(actions, logs, startedAt, 'weekly', now),
  ].filter((window): window is WindowStatus => window !== null);

  if (windows.length === 0) return FUEL_CAPACITY;
  return clampFuel(Math.min(...windows.map((window) => window.fuel)));
}

/**
 * Fuel recorded at the end of a calendar day. The daily window resolves to a
 * full tank only when every daily target was met, otherwise it resolves empty.
 * Weekly windows resolve on the last day of the week and drain normally before
 * that.
 */
export function fuelAtDayEnd(
  actions: FuelAction[],
  logs: ActionLog[],
  startedAt: number,
  dayStart: number,
): number {
  const dayEnd = nextDayStart(dayStart);
  const ts = dayEnd - 1;
  const values: number[] = [];

  const daily = windowStatusAt(actions, logs, startedAt, 'daily', ts);
  if (daily) {
    values.push(daily.complete ? FUEL_CAPACITY : 0);
  }

  const weekly = windowStatusAt(actions, logs, startedAt, 'weekly', ts);
  if (weekly) {
    values.push(
      weekly.end <= dayEnd
        ? weekly.complete
          ? FUEL_CAPACITY
          : 0
        : weekly.fuel,
    );
  }

  if (values.length === 0) return FUEL_CAPACITY;
  return clampFuel(Math.min(...values));
}

/**
 * Alert notifications that should be dismissed after a fill raises fuel.
 * Empty clears as soon as the tank has any fuel; low clears once fuel is above
 * the warning threshold. Stale notifications are cleared too, even if the
 * tank was already above the relevant threshold before the fill.
 */
export function alertKindsToClose(previousFuel: number, nextFuel: number): AlertKind[] {
  if (nextFuel <= previousFuel) return [];

  const kinds: AlertKind[] = [];
  if (nextFuel > 0) kinds.push('empty');
  if (nextFuel > LOW_FUEL_THRESHOLD) kinds.push('low');
  return kinds;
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
