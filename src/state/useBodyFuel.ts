import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActionPatch } from '../domain/actions';
import { LOW_FUEL_THRESHOLD } from '../domain/constants';
import type {
  AlertPermission,
  AppState,
  FuelAlertEvent,
  PresetId,
  Settings,
} from '../domain/types';
import { vibrateForAlert } from '../services/device';
import {
  readNotificationPermission,
  requestNotificationPermission,
  sendFuelNotification,
} from '../services/notifications';
import { playAlertTone, unlockAudio } from '../services/sound';
import { createFreshState, createSampleState } from './seed';
import { clearStoredState, loadStoredState, saveStoredState } from './storage';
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
} from './transitions';

const TICK_INTERVAL_MS = 15_000;

interface BootResult {
  state: AppState;
  pendingAlerts: FuelAlertEvent[];
}

function bootState(now: number): BootResult {
  const stored = loadStoredState();
  if (stored) {
    const advanced = advanceTo(stored, now);
    return {
      state: advanced,
      pendingAlerts: alertEventsForTransition(stored, advanced),
    };
  }
  return { state: createSampleState(now), pendingAlerts: [] };
}

export interface FillBurst {
  key: number;
  amount: number;
}

export interface BodyFuelController {
  state: AppState;
  notificationPermission: AlertPermission;
  fillBurst: FillBurst | null;
  emptyPulse: number;
  logAction: (actionId: string) => void;
  selectPreset: (preset: PresetId) => void;
  updateAction: (actionId: string, patch: ActionPatch) => void;
  addAction: () => void;
  removeAction: (actionId: string) => void;
  setToneEnabled: (enabled: boolean) => void;
  setNotificationsEnabled: (enabled: boolean) => Promise<AlertPermission>;
  testWarning: () => void;
  previewFuel: (level: number) => void;
  resetAll: () => void;
  restoreSample: () => void;
}

export function useBodyFuel(): BodyFuelController {
  const bootRef = useRef<BootResult | null>(null);
  if (bootRef.current === null) {
    bootRef.current = bootState(Date.now());
  }

  const [state, setState] = useState<AppState>(bootRef.current.state);
  const [notificationPermission, setNotificationPermission] = useState<AlertPermission>(() =>
    readNotificationPermission(),
  );
  const [fillBurst, setFillBurst] = useState<FillBurst | null>(null);
  const [emptyPulse, setEmptyPulse] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;

  const fillTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const fillCounterRef = useRef(0);
  const pendingFiredRef = useRef(false);
  const previousStateRef = useRef<AppState | null>(null);

  const runAlert = useCallback((event: FuelAlertEvent, settings: Settings) => {
    if (settings.toneEnabled) {
      playAlertTone(event.kind);
    }
    vibrateForAlert(event.kind);
    if (settings.notificationsEnabled) {
      void sendFuelNotification(event.kind, event.fuel);
    }
    if (event.kind === 'empty') {
      setEmptyPulse((count) => count + 1);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = window.setTimeout(() => {
        pulseTimerRef.current = null;
      }, 1200);
    }
  }, []);

  // Fire alerts that were crossed while the app was closed.
  useEffect(() => {
    if (pendingFiredRef.current) return;
    pendingFiredRef.current = true;
    const pending = bootRef.current?.pendingAlerts ?? [];
    const settings = bootRef.current?.state.settings;
    if (settings) {
      for (const event of pending) runAlert(event, settings);
    }
  }, [runAlert]);

  // Fire alerts whenever a live state update crosses a threshold.
  useEffect(() => {
    const previous = previousStateRef.current;
    previousStateRef.current = state;
    if (!previous) return;
    const events = alertEventsForTransition(previous, state);
    for (const event of events) runAlert(event, state.settings);
  }, [state, runAlert]);

  // Advance the tank clock on a timer and whenever the app becomes active again.
  useEffect(() => {
    const tick = () => {
      setState((previous) => advanceTo(previous, Date.now()));
      setNotificationPermission(readNotificationPermission());
    };

    const interval = window.setInterval(tick, TICK_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', tick);
    window.addEventListener('online', tick);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', tick);
      window.removeEventListener('online', tick);
    };
  }, []);

  // Persist every state change.
  useEffect(() => {
    saveStoredState(state);
  }, [state]);

  // Browsers only allow audio after a user gesture; unlock it early.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(
    () => () => {
      if (fillTimerRef.current !== null) window.clearTimeout(fillTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    },
    [],
  );

  const logAction = useCallback((actionId: string) => {
    const now = Date.now();
    const action = stateRef.current.actions.find(
      (item) => item.id === actionId && item.enabled,
    );
    setState((previous) => logActionAt(previous, actionId, now));
    if (!action) return;

    fillCounterRef.current += 1;
    setFillBurst({ key: fillCounterRef.current, amount: action.fuel });
    if (fillTimerRef.current !== null) window.clearTimeout(fillTimerRef.current);
    fillTimerRef.current = window.setTimeout(() => {
      setFillBurst(null);
      fillTimerRef.current = null;
    }, 1400);
  }, []);

  const selectPreset = useCallback((preset: PresetId) => {
    const now = Date.now();
    setState((previous) => applyPresetInState(previous, preset, now));
  }, []);

  const updateAction = useCallback((actionId: string, patch: ActionPatch) => {
    const now = Date.now();
    setState((previous) => updateActionInState(previous, actionId, patch, now));
  }, []);

  const addAction = useCallback(() => {
    const now = Date.now();
    setState((previous) => addCustomActionInState(previous, {}, now));
  }, []);

  const removeAction = useCallback((actionId: string) => {
    const now = Date.now();
    setState((previous) => removeActionInState(previous, actionId, now));
  }, []);

  const setToneEnabled = useCallback((enabled: boolean) => {
    const now = Date.now();
    setState((previous) => updateSettingsInState(previous, { toneEnabled: enabled }, now));
  }, []);

  const setNotificationsEnabled = useCallback(async (enabled: boolean) => {
    const now = Date.now();
    if (!enabled) {
      setState((previous) =>
        updateSettingsInState(previous, { notificationsEnabled: false }, now),
      );
      return readNotificationPermission();
    }

    const result = await requestNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      setState((previous) =>
        updateSettingsInState(previous, { notificationsEnabled: true }, now),
      );
    }
    return result;
  }, []);

  const testWarning = useCallback(() => {
    playAlertTone('low');
    vibrateForAlert('low');
    if (stateRef.current.settings.notificationsEnabled) {
      void sendFuelNotification('low', LOW_FUEL_THRESHOLD - 2);
    }
  }, []);

  const previewFuel = useCallback(
    (level: number) => {
      const now = Date.now();
      const previous = stateRef.current;
      const next = previewFuelInState(previous, level, now);
      const events = alertEventsForTransition(previous, next);
      stateRef.current = next;
      setState(next);

      // Previewing the same warning twice should still give feedback.
      if (events.length === 0 && level <= LOW_FUEL_THRESHOLD) {
        const kind = level <= 0 ? 'empty' : 'low';
        runAlert({ kind, fuel: level }, previous.settings);
      }
    },
    [runAlert],
  );

  const resetAll = useCallback(() => {
    const now = Date.now();
    const next = createFreshState(now);
    clearStoredState();
    stateRef.current = next;
    setState(next);
    setFillBurst(null);
  }, []);

  const restoreSample = useCallback(() => {
    const now = Date.now();
    const next = createSampleState(now);
    stateRef.current = next;
    setState(next);
    setFillBurst(null);
  }, []);

  return {
    state,
    notificationPermission,
    fillBurst,
    emptyPulse,
    logAction,
    selectPreset,
    updateAction,
    addAction,
    removeAction,
    setToneEnabled,
    setNotificationsEnabled,
    testWarning,
    previewFuel,
    resetAll,
    restoreSample,
  };
}
