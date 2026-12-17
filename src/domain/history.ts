import { dateKey, shiftDateKey, startOfDay } from './dates';
import { clampFuel, computeFuel, fuelAtDayEnd } from './fuel';
import type { ActionLog, FuelAction, HistoryPoint } from './types';

export const HISTORY_RETENTION_DAYS = 180;

function roundFuel(value: number): number {
  return Math.round(clampFuel(value) * 100) / 100;
}

/** Insert or replace one day's fuel reading, keeping the list chronological. */
export function upsertHistory(
  history: HistoryPoint[],
  date: string,
  fuel: number,
): HistoryPoint[] {
  const point: HistoryPoint = { date, fuel: roundFuel(fuel) };
  const next = history.filter((item) => item.date !== date);
  next.push(point);
  next.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return next;
}

/**
 * Record end-of-day readings for every calendar day crossed since the last
 * update, then set today's live reading. This keeps the report complete even
 * if the app was closed for several days.
 */
export function backfillHistory(
  history: HistoryPoint[],
  fromTs: number,
  toTs: number,
  fuelAtEndOfDay: (dayStart: number) => number,
  currentFuel: number,
): HistoryPoint[] {
  if (toTs < fromTs) return history;

  let next = history;
  const startKey = dateKey(fromTs);
  const endKey = dateKey(toTs);

  if (startKey === endKey) {
    return upsertHistory(next, endKey, currentFuel);
  }

  let cursor = startKey;
  let guard = 0;
  while (cursor < endKey && guard < 4000) {
    next = upsertHistory(next, cursor, fuelAtEndOfDay(dayStartForKey(cursor)));
    cursor = shiftDateKey(cursor, 1);
    guard += 1;
  }

  return upsertHistory(next, endKey, currentFuel);
}

/** Build a fresh daily history from logs and the current compliance rules. */
export function rebuildHistory(
  actions: FuelAction[],
  logs: ActionLog[],
  startedAt: number,
  now: number,
): HistoryPoint[] {
  const startKey = dateKey(startedAt);
  const endKey = dateKey(now);
  const todayFuel = computeFuel(actions, logs, startedAt, now);
  let history: HistoryPoint[] = [];
  let cursor = startKey;
  let guard = 0;

  while (cursor <= endKey && guard < 4000) {
    if (cursor === endKey) {
      history = upsertHistory(history, cursor, todayFuel);
    } else {
      history = upsertHistory(
        history,
        cursor,
        fuelAtDayEnd(actions, logs, startedAt, dayStartForKey(cursor)),
      );
    }
    cursor = shiftDateKey(cursor, 1);
    guard += 1;
  }

  return history;
}

export function pruneHistory(history: HistoryPoint[], now: number): HistoryPoint[] {
  const oldestKey = shiftDateKey(dateKey(now), -HISTORY_RETENTION_DAYS);
  return history.filter((point) => point.date >= oldestKey);
}

export function historyToMap(history: HistoryPoint[]): Map<string, number> {
  return new Map(history.map((point) => [point.date, point.fuel]));
}

export function historyDateSet(history: HistoryPoint[]): Set<string> {
  return new Set(history.map((point) => point.date));
}

/** Local start-of-day timestamp for a YYYY-MM-DD key. */
export function dayStartForKey(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  return startOfDay(new Date(year, month - 1, day, 12, 0, 0, 0).getTime());
}
