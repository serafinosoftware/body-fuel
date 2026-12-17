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
  computeFuel,
  fuelAtDayEnd,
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
 * Move the tank forward to `now`: recompute fuel from task compliance,
 * backfill daily history, and arm any alerts whose thresholds were crossed.
 */
export function advanceTo(state: AppState, now: number): AppState {
  if (now <= state.lastUpdated) return state;

  const fuel = computeFuel(state.actions, state.logs, state.startedAt, now);
  const alerts = nextAlertState(state.alerts, state.fuel, fuel);
  let history = backfillHistory(
    state.history,
    state.lastUpdated,
    now,
    (dayStart) => fuelAtDayEnd(state.actions, state.logs, state.startedAt, dayStart),
    fuel,
  );
  history = pruneHistory(history, now);

  return {
    ...state,
    fuel,
    lastUpdated: now,
    alerts,
    history,
  };
}

/** Recompute fuel after logs or task configuration change. */
function recomputeFuel(state: AppState, now: number): AppState {
  const fuel = computeFuel(state.actions, state.logs, state.startedAt, now);
  const alerts = nextAlertState(state.alerts, state.fuel, fuel);
  const history = upsertHistory(state.history, dateKey(now), fuel);
  return {
    ...state,
    fuel,
    alerts,
    history,
  };
}

/** Log one required completion of an action. */
export function logActionAt(state: AppState, actionId: string, now: number): AppState {
  const advanced = advanceTo(state, now);
  const action = advanced.actions.find((item) => item.id === actionId);
  if (!action || !action.enabled) return advanced;

  const log = {
    id: `${actionId}-${now}-${advanced.logs.length}`,
    actionId,
    at: now,
  };

  return recomputeFuel({ ...advanced, logs: [...advanced.logs, log] }, now);
}

export function applyPresetInState(state: AppState, preset: PresetId, now: number): AppState {
  const advanced = advanceTo(state, now);
  return recomputeFuel(
    { ...advanced, actions: applyPreset(advanced.actions, preset) },
    now,
  );
}

export function updateActionInState(
  state: AppState,
  actionId: string,
  patch: ActionPatch,
  now: number,
): AppState {
  const advanced = advanceTo(state, now);
  return recomputeFuel(
    { ...advanced, actions: updateAction(advanced.actions, actionId, patch) },
    now,
  );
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
  return recomputeFuel(
    {
      ...advanced,
      actions: [...advanced.actions, createCustomAction(advanced.actions, draft)],
    },
    now,
  );
}

export function removeActionInState(state: AppState, actionId: string, now: number): AppState {
  const advanced = advanceTo(state, now);
  const target = advanced.actions.find((action) => action.id === actionId);
  if (!target || target.kind !== 'custom') return advanced;

  return recomputeFuel(
    {
      ...advanced,
      actions: removeCustomAction(advanced.actions, actionId),
      logs: advanced.logs.filter((log) => log.actionId !== actionId),
    },
    now,
  );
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

/** Alerts produced by a transition between two states. */
export function alertEventsForTransition(previous: AppState, next: AppState): FuelAlertEvent[] {
  return getNewAlerts(previous.alerts, next.alerts, next.fuel);
}
