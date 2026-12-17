import {
  applyPreset,
  canAddAction,
  createCustomAction,
  removeCustomAction,
  updateAction,
  type ActionPatch,
} from '../domain/actions';
import { MAX_ACTIONS } from '../domain/constants';
import { dateKey } from '../domain/dates';
import {
  applyFill,
  clampFuel,
  fuelAfterElapsed,
  getNewAlerts,
  nextAlertState,
} from '../domain/fuel';
import { backfillHistory, pruneHistory, upsertHistory } from '../domain/history';
import type {
  ActionDraft,
  AppState,
  FuelAlertEvent,
  PresetId,
  Settings,
} from '../domain/types';

/**
 * Move the tank forward to `now`: burn fuel continuously, backfill daily
 * history, and arm any alerts whose thresholds were crossed.
 */
export function advanceTo(state: AppState, now: number): AppState {
  if (now <= state.lastUpdated) return state;

  const nextFuel = fuelAfterElapsed(state.fuel, now - state.lastUpdated);
  const alerts = nextAlertState(state.alerts, state.fuel, nextFuel);
  let history = backfillHistory(
    state.history,
    state.lastUpdated,
    state.fuel,
    now,
    nextFuel,
  );
  history = pruneHistory(history, now);

  return {
    ...state,
    fuel: nextFuel,
    lastUpdated: now,
    alerts,
    history,
  };
}

/** Log one completion of an action and add its fuel to the tank. */
export function logActionAt(state: AppState, actionId: string, now: number): AppState {
  const advanced = advanceTo(state, now);
  const action = advanced.actions.find((item) => item.id === actionId);
  if (!action || !action.enabled) return advanced;

  const fuel = applyFill(advanced.fuel, action.fuel);
  const alerts = nextAlertState(advanced.alerts, advanced.fuel, fuel);
  const log = {
    id: `${actionId}-${now}-${advanced.logs.length}`,
    actionId,
    at: now,
  };
  const logs = [...advanced.logs, log];
  const history = upsertHistory(advanced.history, dateKey(now), fuel);

  return {
    ...advanced,
    fuel,
    alerts,
    logs,
    history,
  };
}

export function applyPresetInState(state: AppState, preset: PresetId, now: number): AppState {
  const advanced = advanceTo(state, now);
  return {
    ...advanced,
    actions: applyPreset(advanced.actions, preset),
  };
}

export function updateActionInState(
  state: AppState,
  actionId: string,
  patch: ActionPatch,
  now: number,
): AppState {
  const advanced = advanceTo(state, now);
  return {
    ...advanced,
    actions: updateAction(advanced.actions, actionId, patch),
  };
}

export function addCustomActionInState(
  state: AppState,
  draft: ActionDraft,
  now: number,
): AppState {
  const advanced = advanceTo(state, now);
  if (!canAddAction(advanced.actions) || advanced.actions.length >= MAX_ACTIONS) {
    return advanced;
  }
  return {
    ...advanced,
    actions: [...advanced.actions, createCustomAction(advanced.actions, draft)],
  };
}

export function removeActionInState(state: AppState, actionId: string, now: number): AppState {
  const advanced = advanceTo(state, now);
  const target = advanced.actions.find((action) => action.id === actionId);
  if (!target || target.kind !== 'custom') return advanced;

  return {
    ...advanced,
    actions: removeCustomAction(advanced.actions, actionId),
    logs: advanced.logs.filter((log) => log.actionId !== actionId),
  };
}

export function updateSettingsInState(
  state: AppState,
  patch: Partial<Settings>,
  now: number,
): AppState {
  const advanced = advanceTo(state, now);
  return {
    ...advanced,
    settings: { ...advanced.settings, ...patch },
  };
}

/**
 * Jump the tank to a specific level for previewing warning and empty states.
 * Normal threshold flags apply, so crossing a threshold fires alerts.
 */
export function previewFuelInState(state: AppState, level: number, now: number): AppState {
  const advanced = advanceTo(state, now);
  const fuel = clampFuel(level);
  const alerts = nextAlertState(advanced.alerts, advanced.fuel, fuel);
  const history = upsertHistory(advanced.history, dateKey(now), fuel);
  return {
    ...advanced,
    fuel,
    alerts,
    history,
  };
}

/** Alerts produced by a transition between two states. */
export function alertEventsForTransition(previous: AppState, next: AppState): FuelAlertEvent[] {
  return getNewAlerts(previous.alerts, next.alerts, next.fuel);
}
