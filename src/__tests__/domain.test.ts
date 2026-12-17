import { describe, expect, it } from 'vitest';
import {
  applyPreset,
  canAddAction,
  countAllForCurrentPeriods,
  countForCurrentPeriod,
  createCustomAction,
  createPresetActions,
  detectPreset,
  isGoalMet,
  removeCustomAction,
  updateAction,
} from '../domain/actions';
import {
  DANGER_COLOR,
  DRAIN_PER_DAY,
  FUEL_CAPACITY,
  LOW_FUEL_THRESHOLD,
  MAX_ACTIONS,
  WARNING_COLOR,
} from '../domain/constants';
import {
  applyFill,
  clampFuel,
  fuelAfterElapsed,
  getFuelStatus,
  getNewAlerts,
  nextAlertState,
  NO_ALERTS,
} from '../domain/fuel';
import { dayStartForKey } from '../domain/history';
import type { FuelAction } from '../domain/types';

const local = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min, 0, 0).getTime();

describe('official constants and fuel math', () => {
  it('uses the official warning and danger colors', () => {
    expect(WARNING_COLOR).toBe('#F9A900');
    expect(DANGER_COLOR).toBe('#9B2423');
  });

  it('drains 18% per day (16% daily + 14% weekly)', () => {
    expect(DRAIN_PER_DAY).toBeCloseTo(18, 5);
    const day = 24 * 60 * 60 * 1000;
    expect(fuelAfterElapsed(100, day)).toBeCloseTo(82, 1);
    expect(fuelAfterElapsed(100, day * 7)).toBeCloseTo(0, 1);
  });

  it('clamps fuel between 0 and 100 and caps fills', () => {
    expect(clampFuel(-4)).toBe(0);
    expect(clampFuel(140)).toBe(100);
    expect(clampFuel(Number.NaN)).toBe(0);
    expect(applyFill(95, 12)).toBe(FUEL_CAPACITY);
    expect(applyFill(50, 0)).toBe(50);
    expect(applyFill(50, -5)).toBe(50);
  });

  it('detects fuel status thresholds', () => {
    expect(getFuelStatus(100)).toBe('ok');
    expect(getFuelStatus(LOW_FUEL_THRESHOLD + 0.01)).toBe('ok');
    expect(getFuelStatus(LOW_FUEL_THRESHOLD)).toBe('low');
    expect(getFuelStatus(0.5)).toBe('low');
    expect(getFuelStatus(0)).toBe('empty');
  });
});

describe('alert state machine', () => {
  it('arms low alert when crossing into low, once per episode', () => {
    const low = nextAlertState(NO_ALERTS, 50, 15);
    expect(low).toEqual({ lowNotified: true, emptyNotified: false });
    expect(getNewAlerts(NO_ALERTS, low, 15)).toEqual([{ kind: 'low', fuel: 15 }]);

    const stillLow = nextAlertState(low, 15, 10);
    expect(getNewAlerts(low, stillLow, 10)).toEqual([]);
  });

  it('emits only an empty alert when dropping straight to empty', () => {
    const empty = nextAlertState(NO_ALERTS, 50, 0);
    expect(empty).toEqual({ lowNotified: true, emptyNotified: true });
    expect(getNewAlerts(NO_ALERTS, empty, 0)).toEqual([{ kind: 'empty', fuel: 0 }]);
  });

  it('emits empty alert when going from low to empty', () => {
    const low = nextAlertState(NO_ALERTS, 50, 18);
    const empty = nextAlertState(low, 18, 0);
    expect(getNewAlerts(low, empty, 0)).toEqual([{ kind: 'empty', fuel: 0 }]);
  });

  it('re-arms alerts after refueling above the threshold', () => {
    const empty = nextAlertState(NO_ALERTS, 50, 0);
    const ok = nextAlertState(empty, 0, 40);
    expect(ok).toEqual({ lowNotified: false, emptyNotified: false });
    const lowAgain = nextAlertState(ok, 40, 12);
    expect(getNewAlerts(ok, lowAgain, 12)).toEqual([{ kind: 'low', fuel: 12 }]);
  });
});

describe('actions and presets', () => {
  it('Critical enables drink and meal twice per day', () => {
    const actions = createPresetActions('critical');
    expect(detectPreset(actions)).toBe('critical');
    const enabled = actions.filter((a) => a.enabled);
    expect(enabled.map((a) => a.name)).toEqual(['Caffeine-free drink', 'Meal equivalent']);
    expect(enabled.every((a) => a.period === 'daily' && a.target === 2)).toBe(true);
    expect(actions.filter((a) => !a.enabled).map((a) => a.id)).toEqual(['shower', 'laundry']);
  });

  it('Basics enables all four built-in actions', () => {
    const actions = createPresetActions('basics');
    expect(detectPreset(actions)).toBe('basics');
    const byId = Object.fromEntries(actions.map((a) => [a.id, a]));
    expect(byId.shower).toMatchObject({ period: 'weekly', target: 1, enabled: true });
    expect(byId.laundry).toMatchObject({ period: 'weekly', target: 1, enabled: true });
    expect(actions.every((a) => a.enabled)).toBe(true);
  });

  it('applyPreset keeps custom actions and restores built-ins', () => {
    let actions = createPresetActions('basics');
    actions = [
      ...actions,
      createCustomAction(actions, { name: 'Stretch', icon: '🧘', period: 'daily', target: 3 }),
    ];
    actions = updateAction(actions, 'meal', { target: 4 });
    expect(detectPreset(actions)).toBe('custom');

    const next = applyPreset(actions, 'critical');
    expect(detectPreset(next)).toBe('critical');
    expect(next.find((a) => a.id === 'meal')?.target).toBe(2);
    expect(next.some((a) => a.kind === 'custom' && a.name === 'Stretch')).toBe(true);
  });

  it('adds, edits, clamps, and removes custom actions', () => {
    const base = createPresetActions('critical');
    const custom = createCustomAction(base, {
      name: '  Vitamins ',
      icon: '💊',
      period: 'weekly',
      target: 99,
    });
    expect(custom).toMatchObject({
      id: 'custom-1',
      kind: 'custom',
      icon: '💊',
      period: 'weekly',
      target: 12,
      fuel: 10,
      enabled: true,
    });
    const withCustom = [...base, custom];
    const edited = updateAction(withCustom, custom.id, { period: 'daily', target: 0 });
    expect(edited.find((a) => a.id === custom.id)).toMatchObject({ period: 'daily', target: 1, fuel: 8 });
    const trimmed = removeCustomAction(edited, custom.id);
    expect(trimmed.some((a) => a.id === custom.id)).toBe(false);
    expect(removeCustomAction(edited, 'meal').some((a) => a.id === 'meal')).toBe(true);
  });

  it('stops adding actions at the limit', () => {
    let actions: FuelAction[] = [];
    while (canAddAction(actions)) {
      actions = [...actions, createCustomAction(actions)];
    }
    expect(actions).toHaveLength(MAX_ACTIONS);
    expect(canAddAction(actions)).toBe(false);
  });

  it('labels goals as met when count reaches target', () => {
    expect(isGoalMet(1, 2)).toBe(false);
    expect(isGoalMet(2, 2)).toBe(true);
    expect(isGoalMet(3, 2)).toBe(true);
  });
});

describe('period counts', () => {
  const drink = createPresetActions('critical')[0];
  const shower = createPresetActions('critical')[2];

  it('daily counts reset at local midnight', () => {
    const logs = [
      { id: 'a', actionId: drink.id, at: local(2026, 3, 10, 23, 59) },
      { id: 'b', actionId: drink.id, at: local(2026, 3, 11, 0, 0) },
      { id: 'c', actionId: drink.id, at: local(2026, 3, 11, 8, 0) },
    ];
    expect(countForCurrentPeriod(logs, drink, local(2026, 3, 11, 12))).toBe(2);
    expect(countForCurrentPeriod(logs, drink, local(2026, 3, 10, 23, 59))).toBe(1);
  });

  it('weekly counts start on Sunday local', () => {
    // 2026-03-11 is a Wednesday. Week starts Sunday 2026-03-08.
    const logs = [
      { id: 'sat', actionId: shower.id, at: local(2026, 3, 7, 20) },
      { id: 'sun', actionId: shower.id, at: local(2026, 3, 8, 0, 1) },
      { id: 'wed', actionId: shower.id, at: local(2026, 3, 11, 9) },
    ];
    expect(countForCurrentPeriod(logs, shower, local(2026, 3, 11, 12))).toBe(2);
    // Saturday still belongs to the previous week.
    expect(countForCurrentPeriod(logs, shower, local(2026, 3, 7, 22))).toBe(1);
  });

  it('counts all actions for current periods', () => {
    const actions = createPresetActions('basics');
    const now = local(2026, 3, 11, 12);
    const logs = [
      { id: '1', actionId: 'drink', at: now - 1000 },
      { id: '2', actionId: 'meal', at: now - 2000 },
      { id: '3', actionId: 'meal', at: now - 3000 },
      { id: '4', actionId: 'laundry', at: local(2026, 3, 9, 10) },
    ];
    expect(countAllForCurrentPeriods(actions, logs, now)).toEqual({
      drink: 1,
      meal: 2,
      shower: 0,
      laundry: 1,
    });
  });
});

describe('history key parsing', () => {
  it('computes local start of day from a date key', () => {
    expect(dayStartForKey('2026-03-11')).toBe(local(2026, 3, 11, 0));
  });
});
