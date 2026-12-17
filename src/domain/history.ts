import { DRAIN_PER_MS } from './constants';
import { dateKey, shiftDateKey, startOfDay } from './dates';
import { clampFuel } from './fuel';
import type { HistoryPoint } from './types';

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
  fuelAtFrom: number,
  toTs: number,
  finalFuel: number,
): HistoryPoint[] {
  if (toTs < fromTs) return history;

  let next = history;
  const startKey = dateKey(fromTs);
  const endKey = dateKey(toTs);

  if (startKey === endKey) {
    return upsertHistory(next, endKey, finalFuel);
  }

  let cursor = startKey;
  let guard = 0;
  while (cursor < endKey && guard < 4000) {
    // Last millisecond of this local day.
    const boundaryKey = shiftDateKey(cursor, 1);
    const [year, month, day] = boundaryKey.split('-').map(Number);
    const boundaryTs = new Date(year, month - 1, day, 0, 0, 0, 0).getTime() - 1;
    const snapshot = clampFuel(fuelAtFrom - DRAIN_PER_MS * (boundaryTs - fromTs));
    next = upsertHistory(next, cursor, snapshot);
    cursor = boundaryKey;
    guard += 1;
  }

  return upsertHistory(next, endKey, finalFuel);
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
