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
  ACTION_ICON_CHOICES,
  DANGER_COLOR,
  FUEL_BAR_COUNT,
  FUEL_CAPACITY,
  LOW_FUEL_THRESHOLD,
  MAX_ACTIONS,
  WARNING_COLOR,
} from '../domain/constants';
import {
  alertKindsToClose,
  clampFuel,
  computeFuel,
  fuelAtDayEnd,
  fuelBarCount,
  getFuelStatus,
  getNewAlerts,
  nextAlertState,
  NO_ALERTS,
  windowPassed,
  windowStatusAt,
} from '../domain/fuel';
import { dayStartForKey } from '../domain/history';
import type { ActionLog, FuelAction } from '../domain/types';

const local = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min, 0, 0).getTime();

function log(actionId: string, at: number, id = `${actionId}-${at}`): ActionLog {
  return { id, actionId, at };
}

function completeDailyLogs(dayStart: number): ActionLog[] {
  return [
    log('drink', dayStart + 8 * 60 * 60 * 1000, 'drink-1'),
    log('drink', dayStart + 15 * 60 * 60 * 1000, 'drink-2'),
    log('meal', dayStart + 12 * 60 * 60 * 1000, 'meal-1'),
    log('meal', dayStart + 18 * 60 * 60 * 1000, 'meal-2'),
  ];
}

const criticalActions = createPresetActions('critical');
const basicsActions = createPresetActions('basics');
const weeklyActions = basicsActions.filter(
  (action): action is FuelAction => action.enabled && action.period === 'weekly',
);

describe('official constants and fuel display', () => {
  it('uses the official warning and danger colors', () => {
    expect(WARNING_COLOR).toBe('#F9A900');
    expect(DANGER_COLOR).toBe('#9B2423');
  });

  it('offers praying hands instead of a meditation icon', () => {
    expect(ACTION_ICON_CHOICES).toContain('🙏');
    expect(ACTION_ICON_CHOICES).not.toContain('🧘');
  });

  it('clamps fuel between 0 and 100', () => {
    expect(clampFuel(-4)).toBe(0);
    expect(clampFuel(140)).toBe(100);
    expect(clampFuel(Number.NaN)).toBe(0);
    expect(clampFuel(52.345)).toBe(52.35);
  });

  it('detects fuel status thresholds', () => {
    expect(getFuelStatus(100)).toBe('ok');
    expect(getFuelStatus(LOW_FUEL_THRESHOLD + 0.01)).toBe('ok');
    expect(getFuelStatus(LOW_FUEL_THRESHOLD)).toBe('low');
    expect(getFuelStatus(0.5)).toBe('low');
    expect(getFuelStatus(0)).toBe('empty');
  });

  it('lights whole bars only, with no partial bar', () => {
    expect(FUEL_BAR_COUNT).toBe(10);
    expect(fuelBarCount(0)).toBe(0);
    expect(fuelBarCount(0.01)).toBe(1);
    expect(fuelBarCount(10)).toBe(1);
    expect(fuelBarCount(10.01)).toBe(2);
    expect(fuelBarCount(20)).toBe(2);
    expect(fuelBarCount(52)).toBe(6);
    expect(fuelBarCount(100)).toBe(10);
    expect(fuelBarCount(140)).toBe(10);
    expect(fuelBarCount(-5)).toBe(0);
  });
});

describe('mandatory task windows', () => {
  const dayStart = local(2026, 3, 11, 0);
  const at = (h: number, m = 0) => local(2026, 3, 11, h, m);
  const startedAt = dayStart;

  it('drains evenly from full to empty while no targets are met', () => {
    const start = windowStatusAt(criticalActions, [], startedAt, 'daily', dayStart);
    expect(start?.fuel).toBe(FUEL_CAPACITY);

    const noon = windowStatusAt(criticalActions, [], startedAt, 'daily', at(12));
    expect(noon?.fuel).toBeCloseTo(50, 1);

    const evening = windowStatusAt(criticalActions, [], startedAt, 'daily', at(18));
    expect(evening?.fuel).toBeCloseTo(25, 1);

    const late = windowStatusAt(criticalActions, [], startedAt, 'daily', at(23, 59));
    expect(late?.fuel).toBeLessThan(1);
  });

  it('fills to full only when every daily target is met', () => {
    const logs = completeDailyLogs(dayStart);
    const status = windowStatusAt(criticalActions, logs, startedAt, 'daily', at(12));
    expect(status?.complete).toBe(true);
    expect(status?.fuel).toBe(100);
    expect(windowPassed(criticalActions, logs, 'daily', dayStart, local(2026, 3, 12, 0))).toBe(
      true,
    );
  });

  it('caps each action and never lets extra completions cover another task', () => {
    const onlyDrinks = [
      log('drink', at(8), 'drink-1'),
      log('drink', at(9), 'drink-2'),
      log('drink', at(10), 'drink-3'),
      log('drink', at(11), 'drink-4'),
      log('drink', at(12), 'drink-5'),
    ];
    const status = windowStatusAt(criticalActions, onlyDrinks, startedAt, 'daily', at(18));
    expect(status?.required).toBe(4);
    expect(status?.completed).toBe(2);
    expect(status?.progress).toBe(0.5);
    expect(status?.complete).toBe(false);
    // At 18:00 the even drain would be 25%, but half the required work is done.
    expect(status?.fuel).toBe(50);
  });

  it('requires weekly targets too and uses the weaker window', () => {
    const weekStart = local(2026, 3, 8, 0);
    const tuesdayNoon = local(2026, 3, 10, 12);
    const dailyLogs = completeDailyLogs(local(2026, 3, 10, 0));

    const weekly = windowStatusAt(
      weeklyActions,
      [],
      weekStart,
      'weekly',
      tuesdayNoon,
    );
    expect(weekly?.complete).toBe(false);
    expect(weekly!.fuel).toBeGreaterThan(60);
    expect(weekly!.fuel).toBeLessThan(70);

    const combined = computeFuel(basicsActions, dailyLogs, weekStart, tuesdayNoon);
    expect(combined).toBeCloseTo(weekly!.fuel, 1);
    expect(combined).toBeLessThan(100);

    const weeklyDone = [
      ...dailyLogs,
      log('shower', local(2026, 3, 8, 10), 'shower-1'),
      log('laundry', local(2026, 3, 8, 19), 'laundry-1'),
    ];
    expect(computeFuel(basicsActions, weeklyDone, weekStart, tuesdayNoon)).toBe(100);
  });

  it('carries a kept window forward full and a missed window forward empty', () => {
    const dayOne = local(2026, 3, 10, 0);
    const dayTwo = local(2026, 3, 11, 0);
    const accountStart = local(2026, 3, 9, 0);

    const kept = windowStatusAt(
      criticalActions,
      completeDailyLogs(dayOne),
      accountStart,
      'daily',
      dayTwo,
    );
    expect(kept?.startFuel).toBe(100);
    expect(kept?.fuel).toBe(100);

    const missed = windowStatusAt(
      criticalActions,
      [log('drink', dayOne + 8 * 60 * 60 * 1000, 'only-drink')],
      accountStart,
      'daily',
      dayTwo,
    );
    expect(missed?.startFuel).toBe(0);
    expect(missed?.fuel).toBe(0);
  });

  it('does not punish a partial first window when the next one starts', () => {
    const partialStart = local(2026, 3, 10, 12);
    const nextDay = local(2026, 3, 11, 0);
    const status = windowStatusAt(criticalActions, [], partialStart, 'daily', nextDay);
    expect(status?.startFuel).toBe(100);
    expect(status?.fuel).toBe(100);
  });

  it('imposes no constraint when a period has no enabled actions', () => {
    expect(computeFuel([], [], local(2026, 3, 11, 0), local(2026, 3, 11, 12))).toBe(100);
    expect(computeFuel(weeklyActions, [], local(2026, 3, 8, 0), local(2026, 3, 10, 12))).toBeLessThan(
      100,
    );
  });

  it('resolves completed days to full and missed days to empty in history', () => {
    expect(fuelAtDayEnd(criticalActions, completeDailyLogs(dayStart), startedAt, dayStart)).toBe(
      100,
    );
    expect(fuelAtDayEnd(criticalActions, [], startedAt, dayStart)).toBe(0);
  });

  it('resolves an incomplete weekly target to empty at the end of the week', () => {
    const weekStart = local(2026, 3, 8, 0);
    const saturday = local(2026, 3, 14, 0);
    expect(fuelAtDayEnd(weeklyActions, [], weekStart, saturday)).toBe(0);

    const weeklyDone = [
      log('shower', local(2026, 3, 8, 10), 'shower-1'),
      log('laundry', local(2026, 3, 8, 19), 'laundry-1'),
    ];
    expect(fuelAtDayEnd(weeklyActions, weeklyDone, weekStart, saturday)).toBe(100);
  });
});

describe('closing resolved alert notifications', () => {
  it('closes empty as soon as fuel rises above zero', () => {
    expect(alertKindsToClose(0, 1)).toEqual(['empty']);
    expect(alertKindsToClose(0, 0)).toEqual([]);
    expect(alertKindsToClose(10, 5)).toEqual([]);
  });

  it('closes low only after fuel rises above the warning threshold', () => {
    expect(alertKindsToClose(15, 20)).toEqual(['empty']);
    expect(alertKindsToClose(15, 20.01)).toEqual(['empty', 'low']);
    expect(alertKindsToClose(0, 25)).toEqual(['empty', 'low']);
  });

  it('clears stale notifications after any fill raises fuel', () => {
    expect(alertKindsToClose(50, 100)).toEqual(['empty', 'low']);
    expect(alertKindsToClose(10, 15)).toEqual(['empty']);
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
      createCustomAction(actions, { name: 'Stretch', icon: '🙏', period: 'daily', target: 3 }),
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
      enabled: true,
    });
    const withCustom = [...base, custom];
    const edited = updateAction(withCustom, custom.id, { period: 'daily', target: 0 });
    expect(edited.find((a) => a.id === custom.id)).toMatchObject({
      period: 'daily',
      target: 1,
    });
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
