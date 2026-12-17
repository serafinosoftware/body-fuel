import { describe, expect, it } from 'vitest';
import { countAllForCurrentPeriods, detectPreset } from '../domain/actions';
import { DRAIN_PER_DAY, LOW_FUEL_THRESHOLD, STORAGE_KEY } from '../domain/constants';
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
  previewFuelInState,
  removeActionInState,
  updateActionInState,
  updateSettingsInState,
} from '../state/transitions';

const local = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min, 0, 0).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

function stateAt(overrides: Partial<AppState> = {}): AppState {
  return { ...createFreshState(local(2026, 3, 11, 12)), ...overrides };
}

describe('transitions', () => {
  it('drains fuel continuously and clamps at empty', () => {
    const state = stateAt({ fuel: 100, lastUpdated: local(2026, 3, 11, 0) });
    const after12h = advanceTo(state, local(2026, 3, 11, 12));
    expect(after12h.fuel).toBeCloseTo(100 - DRAIN_PER_DAY / 2, 1);
    const afterWeek = advanceTo(state, local(2026, 3, 18, 0));
    expect(afterWeek.fuel).toBe(0);
    expect(afterWeek.alerts).toEqual({ lowNotified: true, emptyNotified: true });
  });

  it('does not move state backwards in time', () => {
    const state = stateAt();
    expect(advanceTo(state, state.lastUpdated - 1000)).toBe(state);
  });

  it('produces alert events when crossing thresholds over time', () => {
    const state = stateAt({ fuel: 25, lastUpdated: local(2026, 3, 11, 0) });
    const low = advanceTo(state, local(2026, 3, 11, 10));
    expect(low.fuel).toBeLessThan(LOW_FUEL_THRESHOLD);
    expect(alertEventsForTransition(state, low)).toEqual([
      { kind: 'low', fuel: low.fuel },
    ]);

    const empty = advanceTo(state, local(2026, 3, 12, 12));
    expect(alertEventsForTransition(state, empty)).toEqual([{ kind: 'empty', fuel: 0 }]);
  });

  it('backfills history for each day crossed', () => {
    const state = stateAt({ fuel: 100, lastUpdated: local(2026, 3, 9, 0) });
    const next = advanceTo(state, local(2026, 3, 11, 12));
    const byDate = new Map(next.history.map((p) => [p.date, p.fuel]));
    expect(byDate.get('2026-03-09')).toBeCloseTo(82, 1);
    expect(byDate.get('2026-03-10')).toBeCloseTo(64, 1);
    expect(byDate.get('2026-03-11')).toBeCloseTo(next.fuel, 2);
    expect(byDate.get('2026-03-11')).toBeCloseTo(100 - 2.5 * DRAIN_PER_DAY, 1);
  });

  it('prunes history older than retention window', () => {
    const now = local(2026, 3, 11, 12);
    const state = stateAt({
      lastUpdated: local(2025, 1, 1),
      history: [{ date: '2025-01-01', fuel: 100 }],
    });
    const next = advanceTo(state, now);
    expect(next.history.every((point) => point.date >= '2025-09-12')).toBe(true);
  });

  it('logs actions, adds fuel, and caps at 100', () => {
    const state = stateAt({ fuel: 50, lastUpdated: local(2026, 3, 11, 12) });
    const drink = logActionAt(state, 'drink', local(2026, 3, 11, 12, 1));
    expect(drink.fuel).toBeCloseTo(56, 0);
    expect(drink.logs).toHaveLength(1);
    expect(drink.logs[0]).toMatchObject({ actionId: 'drink', at: local(2026, 3, 11, 12, 1) });

    const nearFull = stateAt({ fuel: 98, lastUpdated: local(2026, 3, 11, 12) });
    expect(logActionAt(nearFull, 'meal', local(2026, 3, 11, 12, 1)).fuel).toBe(100);
  });

  it('still adds fuel and logs beyond the target, and ignores disabled actions', () => {
    let state = stateAt({ fuel: 20, lastUpdated: local(2026, 3, 11, 12) });
    for (let i = 0; i < 3; i += 1) {
      state = logActionAt(state, 'drink', local(2026, 3, 11, 12, i + 1));
    }
    const counts = countAllForCurrentPeriods(
      state.actions,
      state.logs,
      local(2026, 3, 11, 12, 5),
    );
    expect(counts.drink).toBe(3);
    expect(state.fuel).toBeGreaterThan(20 + 3 * 6 - 1);

    const critical = applyPresetInState(state, 'critical', local(2026, 3, 11, 12, 6));
    const before = critical.fuel;
    const after = logActionAt(critical, 'shower', local(2026, 3, 11, 12, 7));
    expect(after.logs).toHaveLength(critical.logs.length);
    expect(after.fuel).toBeLessThanOrEqual(before);
  });

  it('updates presets, actions and settings', () => {
    let state = createFreshState(local(2026, 3, 11, 12));
    expect(detectPreset(state.actions)).toBe('basics');
    state = applyPresetInState(state, 'critical', local(2026, 3, 11, 12, 1));
    expect(detectPreset(state.actions)).toBe('critical');

    state = updateActionInState(state, 'drink', { target: 3 }, local(2026, 3, 11, 12, 2));
    expect(state.actions.find((a) => a.id === 'drink')?.target).toBe(3);
    expect(detectPreset(state.actions)).toBe('custom');

    state = addCustomActionInState(state, { name: 'Walk' }, local(2026, 3, 11, 12, 3));
    const custom = state.actions.find((a) => a.kind === 'custom');
    expect(custom).toMatchObject({ name: 'Walk', period: 'daily', target: 1, fuel: 8 });

    state = logActionAt(state, custom!.id, local(2026, 3, 11, 12, 4));
    state = removeActionInState(state, custom!.id, local(2026, 3, 11, 12, 5));
    expect(state.actions.some((a) => a.kind === 'custom')).toBe(false);
    expect(state.logs.some((log) => log.actionId === custom!.id)).toBe(false);
    expect(removeActionInState(state, 'drink', local(2026, 3, 11, 12, 6)).actions.some((a) => a.id === 'drink')).toBe(true);

    state = updateSettingsInState(
      state,
      { notificationsEnabled: true, toneEnabled: false },
      local(2026, 3, 11, 12, 7),
    );
    expect(state.settings).toEqual({ notificationsEnabled: true, toneEnabled: false });
  });

  it('previews fuel levels and fires a fresh alert episode when re-entering', () => {
    const state = createFreshState(local(2026, 3, 11, 12));
    const low = previewFuelInState(state, 15, local(2026, 3, 11, 12, 1));
    expect(low.fuel).toBe(15);
    expect(alertEventsForTransition(state, low)).toEqual([{ kind: 'low', fuel: 15 }]);

    const empty = previewFuelInState(low, 0, local(2026, 3, 11, 12, 2));
    expect(alertEventsForTransition(low, empty)).toEqual([{ kind: 'empty', fuel: 0 }]);

    const full = previewFuelInState(empty, 100, local(2026, 3, 11, 12, 3));
    expect(full.alerts).toEqual({ lowNotified: false, emptyNotified: false });
    const lowAgain = previewFuelInState(full, 15, local(2026, 3, 11, 12, 4));
    expect(alertEventsForTransition(full, lowAgain)).toEqual([{ kind: 'low', fuel: 15 }]);
  });
});

describe('seed states', () => {
  it('creates a fresh full tank with Basics and no logs', () => {
    const now = local(2026, 3, 11, 12);
    const state = createFreshState(now);
    expect(state.fuel).toBe(100);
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
    expect(counts.drink).toBe(0);
    expect(counts.meal).toBe(0);

    const points: ReportPoint[] = Array.from({ length: 7 }, (_, index) => ({
      date: dateKey(now - (6 - index) * DAY_MS),
      fuel: state.history.find((p) => p.date === dateKey(now - (6 - index) * DAY_MS))?.fuel ?? null,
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
    expect(sanitizeStoredState({ version: 1, fuel: 5, lastUpdated: 1, actions: [], logs: [], history: [] })).toBeNull();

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
