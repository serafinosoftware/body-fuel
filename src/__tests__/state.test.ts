import { describe, expect, it } from 'vitest';
import {
  countAllForCurrentPeriods,
  createPresetActions,
  detectPreset,
} from '../domain/actions';
import { LOW_FUEL_THRESHOLD, STORAGE_KEY } from '../domain/constants';
import { dateKey } from '../domain/dates';
import { detectTrend } from '../domain/report';
import type { AppState, ReportPoint } from '../domain/types';
import { createFreshState, createSampleState } from '../state/seed';
import { sanitizeStoredState, loadStoredState, saveStoredState } from '../state/storage';
import {
  addCustomActionInState,
  advanceTo,
  alertEventsForTransition,
  applyPresetInState,
  logActionAt,
  removeActionInState,
  updateActionInState,
  updateSettingsInState,
} from '../state/transitions';

const local = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min, 0, 0).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

function criticalState(now: number, overrides: Partial<AppState> = {}): AppState {
  const base = createFreshState(now);
  return {
    ...base,
    actions: createPresetActions('critical'),
    ...overrides,
  };
}

describe('transitions', () => {
  it('drains evenly while targets are incomplete and empties a missed day', () => {
    const dayStart = local(2026, 3, 11, 0);
    const state = criticalState(dayStart, {
      fuel: 100,
      lastUpdated: dayStart,
      startedAt: dayStart,
    });

    const after12h = advanceTo(state, local(2026, 3, 11, 12));
    expect(after12h.fuel).toBeCloseTo(50, 1);

    const nextDay = advanceTo(after12h, local(2026, 3, 12, 0));
    expect(nextDay.fuel).toBe(0);
    expect(nextDay.alerts).toEqual({ lowNotified: true, emptyNotified: true });
  });

  it('does not move state backwards in time', () => {
    const state = criticalState(local(2026, 3, 11, 12));
    expect(advanceTo(state, state.lastUpdated - 1000)).toBe(state);
  });

  it('produces alert events when crossing thresholds over time', () => {
    const dayStart = local(2026, 3, 11, 0);
    const state = criticalState(dayStart, {
      fuel: 100,
      lastUpdated: dayStart,
      startedAt: dayStart,
    });

    const low = advanceTo(state, local(2026, 3, 11, 20));
    expect(low.fuel).toBeLessThan(LOW_FUEL_THRESHOLD);
    expect(alertEventsForTransition(state, low)).toEqual([
      { kind: 'low', fuel: low.fuel },
    ]);

    const empty = advanceTo(low, local(2026, 3, 12, 0));
    expect(empty.fuel).toBe(0);
    expect(alertEventsForTransition(low, empty)).toEqual([{ kind: 'empty', fuel: 0 }]);
  });

  it('records kept days as full and missed days as empty in history', () => {
    const dayOne = local(2026, 3, 11, 0);
    let state = criticalState(dayOne, {
      fuel: 100,
      lastUpdated: dayOne,
      startedAt: dayOne,
    });

    state = logActionAt(state, 'drink', local(2026, 3, 11, 8));
    state = logActionAt(state, 'drink', local(2026, 3, 11, 15));
    state = logActionAt(state, 'meal', local(2026, 3, 11, 12));
    state = logActionAt(state, 'meal', local(2026, 3, 11, 18));
    expect(state.fuel).toBe(100);

    const dayTwo = advanceTo(state, local(2026, 3, 12, 0));
    const dayOneFuel = new Map(dayTwo.history.map((point) => [point.date, point.fuel]));
    expect(dayOneFuel.get('2026-03-11')).toBe(100);

    const dayTwoLogged = logActionAt(dayTwo, 'drink', local(2026, 3, 12, 8));
    const dayThree = advanceTo(dayTwoLogged, local(2026, 3, 13, 0));
    const dayTwoFuel = new Map(dayThree.history.map((point) => [point.date, point.fuel]));
    expect(dayTwoFuel.get('2026-03-12')).toBe(0);
  });

  it('fills only when every required completion is logged, capping extras', () => {
    const dayStart = local(2026, 3, 11, 0);
    let state = criticalState(dayStart, {
      fuel: 100,
      lastUpdated: dayStart,
      startedAt: dayStart,
    });

    state = advanceTo(state, local(2026, 3, 11, 18));
    expect(state.fuel).toBeCloseTo(25, 1);

    state = logActionAt(state, 'drink', local(2026, 3, 11, 18, 1));
    expect(state.fuel).toBe(25);
    state = logActionAt(state, 'drink', local(2026, 3, 11, 18, 2));
    expect(state.fuel).toBe(50);
    state = logActionAt(state, 'drink', local(2026, 3, 11, 18, 3));
    expect(state.fuel).toBe(50);
    state = logActionAt(state, 'meal', local(2026, 3, 11, 18, 4));
    expect(state.fuel).toBe(75);
    state = logActionAt(state, 'meal', local(2026, 3, 11, 18, 5));
    expect(state.fuel).toBe(100);
  });

  it('recomputes fuel when targets, presets, and custom actions change', () => {
    const dayStart = local(2026, 3, 11, 0);
    let state = criticalState(dayStart, {
      fuel: 100,
      lastUpdated: dayStart,
      startedAt: dayStart,
    });

    state = logActionAt(state, 'drink', local(2026, 3, 11, 8));
    state = logActionAt(state, 'drink', local(2026, 3, 11, 9));
    state = logActionAt(state, 'meal', local(2026, 3, 11, 12));
    state = logActionAt(state, 'meal', local(2026, 3, 11, 13));
    expect(state.fuel).toBe(100);

    state = updateActionInState(state, 'drink', { target: 4 }, local(2026, 3, 11, 14));
    expect(state.fuel).toBeCloseTo((4 / 6) * 100, 0);

    state = addCustomActionInState(
      state,
      { name: 'Walk', period: 'daily', target: 1 },
      local(2026, 3, 11, 14, 1),
    );
    expect(state.fuel).toBeCloseTo((4 / 7) * 100, 0);

    const withBasics = applyPresetInState(state, 'basics', local(2026, 3, 11, 14, 2));
    expect(withBasics.actions.filter((action) => action.enabled && action.period === 'weekly')).toHaveLength(2);
    expect(withBasics.fuel).toBeCloseTo((4 / 5) * 100, 0);

    const custom = state.actions.find((action) => action.kind === 'custom');
    expect(custom).toBeDefined();
    const removed = removeActionInState(
      state,
      custom!.id,
      local(2026, 3, 11, 14, 3),
    );
    expect(removed.actions.some((action) => action.id === custom!.id)).toBe(false);
    expect(removed.fuel).toBeCloseTo((4 / 6) * 100, 0);
  });

  it('updates settings without changing fuel', () => {
    const now = local(2026, 3, 11, 12);
    const state = criticalState(now);
    const next = updateSettingsInState(
      state,
      { notificationsEnabled: true, toneEnabled: false },
      now,
    );
    expect(next.settings).toEqual({ notificationsEnabled: true, toneEnabled: false });
    expect(next.fuel).toBe(state.fuel);
  });
});

describe('seed states', () => {
  it('creates a fresh full tank with Basics and no logs', () => {
    const now = local(2026, 3, 11, 12);
    const state = createFreshState(now);
    expect(state.fuel).toBe(100);
    expect(state.startedAt).toBe(now);
    expect(state.logs).toEqual([]);
    expect(detectPreset(state.actions)).toBe('basics');
    expect(state.history).toEqual([{ date: dateKey(now), fuel: 100 }]);
    expect(state.settings).toEqual({ notificationsEnabled: false, toneEnabled: true });
  });

  it('creates a consistent sample history that is trending down', () => {
    const now = local(2026, 3, 11, 12);
    const state = createSampleState(now);
    expect(detectPreset(state.actions)).toBe('basics');
    expect(state.history.length).toBeGreaterThanOrEqual(14);
    expect(state.history[state.history.length - 1]).toEqual({
      date: '2026-03-11',
      fuel: state.fuel,
    });

    const counts = countAllForCurrentPeriods(state.actions, state.logs, now);
    expect(counts.drink).toBe(1);
    expect(counts.meal).toBe(0);

    const points: ReportPoint[] = Array.from({ length: 7 }, (_, index) => ({
      date: dateKey(now - (6 - index) * DAY_MS),
      fuel:
        state.history.find((p) => p.date === dateKey(now - (6 - index) * DAY_MS))
          ?.fuel ?? null,
    }));
    expect(points.every((point) => point.fuel !== null)).toBe(true);
    expect(detectTrend(points).direction).toBe('down');
    expect(state.fuel).toBeGreaterThan(0);
    expect(state.fuel).toBeLessThan(100);
  });
});

describe('storage', () => {
  it('round-trips state through storage', () => {
    const state = createFreshState(local(2026, 3, 11, 12));
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
      removeItem: (key: string) => void memory.delete(key),
    } as Storage;
    saveStoredState(state, storage);
    expect(memory.has(STORAGE_KEY)).toBe(true);
    expect(loadStoredState(storage)).toEqual(state);
  });

  it('sanitizes malformed or tampered payloads', () => {
    expect(sanitizeStoredState(null)).toBeNull();
    expect(sanitizeStoredState({ version: 2 })).toBeNull();
    expect(
      sanitizeStoredState({
        version: 1,
        lastUpdated: 1,
        actions: [],
        logs: [],
        history: [],
      }),
    ).toBeNull();

    const missingStartedAt = { ...createFreshState(local(2026, 3, 11, 12)) } as Record<
      string,
      unknown
    >;
    delete missingStartedAt.startedAt;
    expect(sanitizeStoredState(missingStartedAt)).toBeNull();

    const valid = createFreshState(local(2026, 3, 11, 12));
    const sanitized = sanitizeStoredState({
      ...valid,
      fuel: 150,
      actions: [
        ...valid.actions,
        { id: 'broken', kind: 'nope', name: 'x' },
        { ...valid.actions[0], id: 'extra', target: 999, name: '  Long   name  ' },
      ],
      history: [
        { date: '2026-03-11', fuel: 50 },
        { date: '2026-03-10', fuel: 80 },
        { date: '2026-03-11', fuel: 90 },
        { date: 'bad', fuel: 20 },
      ],
      settings: { notificationsEnabled: 'yes', toneEnabled: false },
      alerts: { lowNotified: 1 },
    });
    expect(sanitized).not.toBeNull();
    expect(sanitized!.fuel).toBe(100);
    expect(sanitized!.actions).toHaveLength(valid.actions.length + 1);
    expect(sanitized!.actions.find((a) => a.id === 'extra')).toMatchObject({
      target: 12,
      name: 'Long name',
    });
    expect(sanitized!.history).toEqual([
      { date: '2026-03-10', fuel: 80 },
      { date: '2026-03-11', fuel: 50 },
    ]);
    expect(sanitized!.settings).toEqual({ notificationsEnabled: false, toneEnabled: false });
    expect(sanitized!.alerts).toEqual({ lowNotified: false, emptyNotified: false });
  });
});
