import { createPresetActions } from '../domain/actions';
import { addCalendarDays, dateKey, startOfDay, startOfWeek } from '../domain/dates';
import { computeFuel, NO_ALERTS } from '../domain/fuel';
import { rebuildHistory } from '../domain/history';
import type { ActionLog, AppState } from '../domain/types';

const DEFAULT_SETTINGS = {
  notificationsEnabled: false,
  toneEnabled: true,
};

/** A clean tank for a brand-new or reset account. */
export function createFreshState(now: number): AppState {
  const actions = createPresetActions('basics');
  const fuel = computeFuel(actions, [], now, now);
  return {
    version: 1,
    fuel,
    lastUpdated: now,
    startedAt: now,
    actions,
    logs: [],
    history: [{ date: dateKey(now), fuel }],
    settings: { ...DEFAULT_SETTINGS },
    alerts: { ...NO_ALERTS },
  };
}

function atLocalTime(dayStart: number, hours: number, minutes: number): number {
  const date = new Date(dayStart);
  date.setHours(hours, minutes, 0, 0);
  return date.getTime();
}

function buildSampleLogs(now: number): ActionLog[] {
  const todayStart = startOfDay(now);
  const firstDayStart = addCalendarDays(todayStart, -13);
  const events: Array<{ at: number; actionId: string }> = [];

  const add = (at: number, actionId: string) => {
    events.push({ at, actionId });
  };

  // Most of the sample period is kept up; the last few days miss a task, so
  // the report has a real downward trend and today's tank is partially filled.
  for (let daysAgo = 13; daysAgo >= 1; daysAgo -= 1) {
    const dayStart = addCalendarDays(todayStart, -daysAgo);
    const keptUp = daysAgo >= 4;
    const drinks = keptUp ? 2 : 1;
    const meals = keptUp ? 2 : 0;

    for (let index = 0; index < drinks; index += 1) {
      add(atLocalTime(dayStart, index === 0 ? 8 : 15, 30), 'drink');
    }
    for (let index = 0; index < meals; index += 1) {
      add(atLocalTime(dayStart, index === 0 ? 12 : 18, 30), 'meal');
    }
  }

  // Today: one drink, no meal.
  add(Math.min(atLocalTime(todayStart, 8, 30), now), 'drink');

  // Complete the weekly actions in each week covered by the sample.
  let weekStart = startOfWeek(firstDayStart);
  const currentWeekStart = startOfWeek(todayStart);
  while (weekStart <= currentWeekStart) {
    const dayStart = Math.max(weekStart, firstDayStart);
    const showerAt = Math.max(weekStart, Math.min(atLocalTime(dayStart, 10, 0), now));
    const laundryAt = Math.max(weekStart, Math.min(atLocalTime(dayStart, 19, 0), now));
    add(showerAt, 'shower');
    add(laundryAt, 'laundry');
    weekStart = addCalendarDays(weekStart, 7);
  }

  events.sort((a, b) => a.at - b.at);
  return events.map((event, index) => ({
    id: `sample-${index}`,
    actionId: event.actionId,
    at: event.at,
  }));
}

/**
 * Sample history shown on first launch so the report, chart, and trend are
 * useful right away. Logs are evaluated with the same compliance rules as the
 * live app, so every number stays consistent.
 */
export function createSampleState(now: number): AppState {
  const todayStart = startOfDay(now);
  const startedAt = addCalendarDays(todayStart, -13);
  const actions = createPresetActions('basics');
  const logs = buildSampleLogs(now);
  const fuel = computeFuel(actions, logs, startedAt, now);
  const history = rebuildHistory(actions, logs, startedAt, now);

  return {
    version: 1,
    fuel,
    lastUpdated: now,
    startedAt,
    actions,
    logs,
    history,
    settings: { ...DEFAULT_SETTINGS },
    alerts: { ...NO_ALERTS },
  };
}
