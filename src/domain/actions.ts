import {
  FUEL_BY_KIND,
  MAX_ACTIONS,
  MAX_ACTION_TARGET,
  PRESET_ACTION_SEEDS,
  PRESET_META,
  defaultCustomFuel,
} from './constants';
import { addCalendarDays, nextDayStart, startOfDay, startOfWeek } from './dates';
import type {
  ActionDraft,
  ActionKind,
  ActionLog,
  FuelAction,
  Period,
  PresetId,
} from './types';

export function clampTarget(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_ACTION_TARGET, Math.max(1, Math.round(value)));
}

export function sanitizeActionName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, 36);
}

export function displayActionName(action: FuelAction): string {
  const trimmed = action.name.trim();
  return trimmed.length > 0 ? trimmed : 'Untitled action';
}

/** Build the built-in actions for a preset. Weekly actions exist but are disabled in Critical. */
export function createPresetActions(preset: PresetId): FuelAction[] {
  const enabledKinds = new Set(PRESET_META[preset].enabledKinds);
  return PRESET_ACTION_SEEDS.map((seed) => ({
    ...seed,
    enabled: enabledKinds.has(seed.kind),
  }));
}

function matchesPresetSeed(action: FuelAction, kind: ActionKind): boolean {
  const seed = PRESET_ACTION_SEEDS.find((item) => item.kind === kind);
  if (!seed) return false;
  return (
    action.name === seed.name &&
    action.icon === seed.icon &&
    action.period === seed.period &&
    action.target === seed.target &&
    action.fuel === seed.fuel
  );
}

/** Which preset, if any, the built-in actions currently match. */
export function detectPreset(actions: FuelAction[]): PresetId | 'custom' {
  const byKind = new Map<ActionKind, FuelAction>();
  for (const action of actions) {
    if (action.kind !== 'custom') byKind.set(action.kind, action);
  }

  const allBuiltInsMatch = PRESET_ACTION_SEEDS.every((seed) => {
    const action = byKind.get(seed.kind);
    return action ? matchesPresetSeed(action, seed.kind) : false;
  });
  if (!allBuiltInsMatch) return 'custom';

  const enabled = new Set(
    actions.filter((action) => action.kind !== 'custom' && action.enabled).map((action) => action.kind),
  );

  const criticalMatch =
    enabled.size === 2 && enabled.has('drink') && enabled.has('meal');
  if (criticalMatch) return 'critical';

  const basicsMatch =
    enabled.size === 4 &&
    enabled.has('drink') &&
    enabled.has('meal') &&
    enabled.has('shower') &&
    enabled.has('laundry');
  if (basicsMatch) return 'basics';

  return 'custom';
}

/**
 * Apply a preset to the built-in actions. Custom actions are kept untouched.
 * Built-in actions are restored to their preset defaults.
 */
export function applyPreset(actions: FuelAction[], preset: PresetId): FuelAction[] {
  const customActions = actions.filter((action) => action.kind === 'custom');
  return [...createPresetActions(preset), ...customActions];
}

function nextCustomId(actions: FuelAction[]): string {
  const used = new Set(actions.map((action) => action.id));
  let index = 1;
  while (used.has(`custom-${index}`)) index += 1;
  return `custom-${index}`;
}

export function createCustomAction(actions: FuelAction[], draft: ActionDraft = {}): FuelAction {
  const period = draft.period ?? 'daily';
  const target = clampTarget(draft.target ?? 1);
  const customCount = actions.filter((action) => action.kind === 'custom').length;
  return {
    id: nextCustomId(actions),
    kind: 'custom',
    name: sanitizeActionName(draft.name ?? `Custom action ${customCount + 1}`),
    icon: draft.icon ?? '✨',
    enabled: true,
    period,
    target,
    fuel: defaultCustomFuel(period),
  };
}

export type ActionPatch = Partial<Pick<FuelAction, 'name' | 'icon' | 'enabled' | 'period' | 'target'>>;

export function updateAction(
  actions: FuelAction[],
  actionId: string,
  patch: ActionPatch,
): FuelAction[] {
  return actions.map((action) => {
    if (action.id !== actionId) return action;
    const next: FuelAction = { ...action };

    if (patch.name !== undefined) next.name = patch.name.slice(0, 36);
    if (patch.icon !== undefined && patch.icon.trim().length > 0) next.icon = patch.icon.slice(0, 8);
    if (patch.enabled !== undefined) next.enabled = patch.enabled;
    if (patch.target !== undefined) next.target = clampTarget(patch.target);
    if (patch.period !== undefined && patch.period !== action.period) {
      next.period = patch.period;
      if (action.kind === 'custom') {
        next.fuel = defaultCustomFuel(patch.period);
      }
    }
    return next;
  });
}

export function removeCustomAction(actions: FuelAction[], actionId: string): FuelAction[] {
  return actions.filter((action) => action.id !== actionId || action.kind !== 'custom');
}

export function canAddAction(actions: FuelAction[]): boolean {
  return actions.length < MAX_ACTIONS;
}

export function getEnabledActions(actions: FuelAction[]): FuelAction[] {
  return actions.filter((action) => action.enabled);
}

/** Start timestamp of the current daily or weekly period. */
export function currentPeriodStart(period: Period, now: number): number {
  return period === 'daily' ? startOfDay(now) : startOfWeek(now);
}

/** Exclusive end timestamp of the current daily or weekly period. */
export function currentPeriodEnd(period: Period, now: number): number {
  if (period === 'daily') return nextDayStart(now);
  return addCalendarDays(startOfWeek(now), 7);
}

export function countLogsInRange(
  logs: ActionLog[],
  actionId: string,
  start: number,
  end: number,
): number {
  let count = 0;
  for (const log of logs) {
    if (log.actionId === actionId && log.at >= start && log.at < end) count += 1;
  }
  return count;
}

export function countForCurrentPeriod(
  logs: ActionLog[],
  action: FuelAction,
  now: number,
): number {
  const start = currentPeriodStart(action.period, now);
  const end = currentPeriodEnd(action.period, now);
  return countLogsInRange(logs, action.id, start, end);
}

export function countAllForCurrentPeriods(
  actions: FuelAction[],
  logs: ActionLog[],
  now: number,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const action of actions) {
    counts[action.id] = countForCurrentPeriod(logs, action, now);
  }
  return counts;
}

export function isGoalMet(count: number, target: number): boolean {
  return count >= target;
}

export function periodUnit(period: Period): 'day' | 'week' {
  return period === 'daily' ? 'day' : 'week';
}

export function periodLabel(period: Period): 'today' | 'this week' {
  return period === 'daily' ? 'today' : 'this week';
}

export function periodNoun(period: Period): 'daily' | 'weekly' {
  return period === 'daily' ? 'daily' : 'weekly';
}

export function actionFuelFor(kind: ActionKind): number {
  return FUEL_BY_KIND[kind];
}
