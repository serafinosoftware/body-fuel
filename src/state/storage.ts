import { clampTarget, sanitizeActionName } from '../domain/actions';
import { STORAGE_KEY } from '../domain/constants';
import { clampFuel, computeFuel, NO_ALERTS } from '../domain/fuel';
import { pruneHistory } from '../domain/history';
import type {
  ActionKind,
  ActionLog,
  AlertState,
  AppState,
  FuelAction,
  HistoryPoint,
  Period,
  Settings,
} from '../domain/types';

const ACTION_KINDS: ActionKind[] = ['drink', 'meal', 'shower', 'laundry', 'custom'];
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseAction(value: unknown): FuelAction | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || value.id.length === 0) return null;
  if (!ACTION_KINDS.includes(value.kind as ActionKind)) return null;
  if (typeof value.name !== 'string') return null;
  if (typeof value.icon !== 'string' || value.icon.length === 0) return null;
  if (typeof value.enabled !== 'boolean') return null;
  if (value.period !== 'daily' && value.period !== 'weekly') return null;
  if (typeof value.target !== 'number') return null;

  return {
    id: value.id,
    kind: value.kind as ActionKind,
    name: sanitizeActionName(value.name),
    icon: value.icon.slice(0, 8),
    enabled: value.enabled,
    period: value.period as Period,
    target: clampTarget(value.target),
  };
}

function parseLog(value: unknown): ActionLog | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || typeof value.actionId !== 'string') return null;
  if (typeof value.at !== 'number' || !Number.isFinite(value.at)) return null;
  return { id: value.id, actionId: value.actionId, at: value.at };
}

function parseHistoryPoint(value: unknown): HistoryPoint | null {
  if (!isRecord(value)) return null;
  if (typeof value.date !== 'string' || !DATE_KEY_PATTERN.test(value.date)) return null;
  if (typeof value.fuel !== 'number' || !Number.isFinite(value.fuel)) return null;
  return { date: value.date, fuel: clampFuel(value.fuel) };
}

function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) return { notificationsEnabled: false, toneEnabled: true };
  return {
    notificationsEnabled: value.notificationsEnabled === true,
    toneEnabled: value.toneEnabled !== false,
  };
}

function parseAlerts(value: unknown): AlertState {
  if (!isRecord(value)) return { ...NO_ALERTS };
  return {
    lowNotified: value.lowNotified === true,
    emptyNotified: value.emptyNotified === true,
  };
}

/** Validate untrusted persisted data. Returns null when the payload is unusable. */
export function sanitizeStoredState(value: unknown): AppState | null {
  if (!isRecord(value)) return null;
  if (value.version !== 1) return null;
  if (typeof value.lastUpdated !== 'number' || !Number.isFinite(value.lastUpdated)) return null;
  if (typeof value.startedAt !== 'number' || !Number.isFinite(value.startedAt)) return null;
  if (!Array.isArray(value.actions) || !Array.isArray(value.logs) || !Array.isArray(value.history)) {
    return null;
  }

  const actions = value.actions.map(parseAction).filter((item): item is FuelAction => item !== null);
  if (actions.length === 0) return null;

  const logs = value.logs.map(parseLog).filter((item): item is ActionLog => item !== null);
  const history = value.history
    .map(parseHistoryPoint)
    .filter((item): item is HistoryPoint => item !== null)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const dedupedHistory = history.filter(
    (point, index) => index === 0 || point.date !== history[index - 1].date,
  );

  const startedAt = value.startedAt;

  return {
    version: 1,
    fuel: computeFuel(actions, logs, startedAt, value.lastUpdated),
    lastUpdated: value.lastUpdated,
    startedAt,
    actions,
    logs,
    history: pruneHistory(dedupedHistory, value.lastUpdated),
    settings: parseSettings(value.settings),
    alerts: parseAlerts(value.alerts),
  };
}

export function loadStoredState(storage: Storage | undefined = getStorage()): AppState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizeStoredState(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function saveStoredState(
  state: AppState,
  storage: Storage | undefined = getStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or blocked (private mode). The app still works in memory.
  }
}

export function clearStoredState(storage: Storage | undefined = getStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore blocked storage.
  }
}

function getStorage(): Storage | undefined {
  try {
    if (typeof window === 'undefined') return undefined;
    return window.localStorage;
  } catch {
    return undefined;
  }
}
